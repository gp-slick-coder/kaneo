import {
  and,
  asc,
  count,
  eq,
  gt,
  inArray,
  lte,
  notInArray,
  sql,
} from "drizzle-orm";
import db from "../../database";
import {
  appWebhookDeliveryTable,
  appWebhookSubscriptionTable,
} from "../schema";
import { pruneAppWebhookDeliveries } from "./prune";
import { MAX_APP_WEBHOOK_ATTEMPTS } from "./retry-schedule";

/** Half of a worker's senders, so a busy or slow app leaves room for others. */
export const MAX_IN_FLIGHT_PER_SUBSCRIPTION = 4;

const dbNow = sql`(clock_timestamp() AT TIME ZONE 'utc')`;
// The same value throughout one statement, unlike dbNow.
const claimedAt = sql`(statement_timestamp() AT TIME ZONE 'utc')`;
const lease = sql`interval '2 minutes'`;

/**
 * Takes the next due delivery, preferring subscriptions with nothing in flight
 * and skipping those at their limit. The attempt counter and a two-minute lease
 * are committed before sending, so another API instance (or a crash) cannot
 * send the same attempt twice and a lost worker's job is picked up later.
 */
export async function claimAppWebhookDelivery() {
  const delivery = appWebhookDeliveryTable;
  const subscription = appWebhookSubscriptionTable;
  return db.transaction(async (tx) => {
    // Claims take turns, or several could take a subscription's last slot.
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('app-webhook-claim'))`,
    );
    // In flight means still leased. A finished attempt that waits for its retry
    // has another distance between its two times.
    const inFlight = await tx
      .select({
        subscriptionId: delivery.subscriptionId,
        deliveries: count(),
      })
      .from(delivery)
      .where(
        and(
          eq(delivery.state, "pending"),
          gt(delivery.nextAttemptAt, dbNow),
          lte(delivery.nextAttemptAt, sql`${dbNow} + ${lease}`),
          eq(delivery.nextAttemptAt, sql`${delivery.lastAttemptAt} + ${lease}`),
        ),
      )
      .groupBy(delivery.subscriptionId);
    const busy = inFlight.map((row) => row.subscriptionId);
    const full = inFlight
      .filter((row) => row.deliveries >= MAX_IN_FLIGHT_PER_SUBSCRIPTION)
      .map((row) => row.subscriptionId);
    const [job] = await tx
      .select({
        delivery,
        url: subscription.url,
        secretSalt: subscription.secretSalt,
      })
      .from(delivery)
      .innerJoin(subscription, eq(delivery.subscriptionId, subscription.id))
      .where(
        and(
          eq(delivery.state, "pending"),
          lte(delivery.nextAttemptAt, dbNow),
          full.length ? notInArray(delivery.subscriptionId, full) : undefined,
        ),
      )
      .orderBy(
        // False sorts first: subscriptions with nothing in flight.
        ...(busy.length ? [asc(inArray(delivery.subscriptionId, busy))] : []),
        asc(delivery.nextAttemptAt),
        asc(delivery.id),
      )
      .limit(1)
      .for("update", { of: delivery, skipLocked: true });
    if (!job) return null;
    if (job.delivery.attempts >= MAX_APP_WEBHOOK_ATTEMPTS) {
      await tx
        .update(delivery)
        .set({ state: "failed", errorCode: "interrupted" })
        .where(eq(delivery.id, job.delivery.id));
      await pruneAppWebhookDeliveries(tx, job.delivery.subscriptionId);
      return null;
    }
    const attempts = job.delivery.attempts + 1;
    await tx
      .update(delivery)
      .set({
        attempts,
        lastAttemptAt: claimedAt,
        nextAttemptAt: sql`${claimedAt} + ${lease}`,
      })
      .where(eq(delivery.id, job.delivery.id));
    return { ...job, delivery: { ...job.delivery, attempts } };
  });
}
