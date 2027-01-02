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
  oauthAppGrantTable,
} from "../schema";
import { pruneAppWebhookDeliveries } from "./prune";
import { MAX_APP_WEBHOOK_ATTEMPTS } from "./retry-schedule";

/**
 * Half of a worker's senders, so a busy or slow app leaves room for others. An
 * app is an OAuth client, whatever the number of its connections and
 * subscriptions.
 */
export const MAX_IN_FLIGHT_PER_APP = 4;

// The same value throughout one statement, so an index can be searched with it.
const dbNow = sql`(statement_timestamp() AT TIME ZONE 'utc')`;
const leaseEnd = sql`${dbNow} + interval '2 minutes'`;

/**
 * Takes the next due delivery, preferring apps with nothing in flight and
 * skipping those at their limit. The attempt counter and a two-minute lease are
 * committed before sending, so another API instance (or a crash) cannot send
 * the same attempt twice and a lost worker's job is picked up later.
 */
export async function claimAppWebhookDelivery() {
  const delivery = appWebhookDeliveryTable;
  const subscription = appWebhookSubscriptionTable;
  const grant = oauthAppGrantTable;
  // A literal, so that the partial index is known to apply.
  const isDue = and(
    sql`${delivery.state} = 'pending'`,
    lte(delivery.nextAttemptAt, dbNow),
  );
  return db.transaction(async (tx) => {
    // Claims take turns, or several could take an app's last slot.
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('app-webhook-claim'))`,
    );
    const inFlight = await tx
      .select({ clientId: grant.clientId, deliveries: count() })
      .from(delivery)
      .innerJoin(subscription, eq(delivery.subscriptionId, subscription.id))
      .innerJoin(grant, eq(subscription.grantId, grant.id))
      .where(
        and(
          sql`${delivery.state} = 'pending'`,
          gt(delivery.leasedUntil, dbNow),
        ),
      )
      .groupBy(grant.clientId);
    const busy = inFlight.map((app) => app.clientId);
    const full = inFlight
      .filter((app) => app.deliveries >= MAX_IN_FLIGHT_PER_APP)
      .map((app) => app.clientId);
    // One candidate per subscription, so a backlog is not read to find it.
    const due = tx
      .select({ id: delivery.id, nextAttemptAt: delivery.nextAttemptAt })
      .from(delivery)
      .where(and(eq(delivery.subscriptionId, subscription.id), isDue))
      .orderBy(asc(delivery.nextAttemptAt), asc(delivery.id))
      .limit(1)
      .as("due");
    const [next] = await tx
      .select({ id: due.id })
      .from(subscription)
      .innerJoin(grant, eq(subscription.grantId, grant.id))
      .crossJoinLateral(due)
      .where(full.length ? notInArray(grant.clientId, full) : undefined)
      .orderBy(
        // False sorts first: apps with nothing in flight.
        ...(busy.length ? [asc(inArray(grant.clientId, busy))] : []),
        asc(due.nextAttemptAt),
        asc(due.id),
      )
      .limit(1);
    if (!next) return null;
    const [job] = await tx
      .select({
        delivery,
        url: subscription.url,
        secretSalt: subscription.secretSalt,
      })
      .from(delivery)
      .innerJoin(subscription, eq(delivery.subscriptionId, subscription.id))
      .where(and(eq(delivery.id, next.id), isDue))
      .for("update", { of: delivery, skipLocked: true });
    if (!job) return null;
    if (job.delivery.attempts >= MAX_APP_WEBHOOK_ATTEMPTS) {
      await tx
        .update(delivery)
        .set({ state: "failed", errorCode: "interrupted", leasedUntil: null })
        .where(eq(delivery.id, job.delivery.id));
      await pruneAppWebhookDeliveries(tx, job.delivery.subscriptionId);
      return null;
    }
    const attempts = job.delivery.attempts + 1;
    await tx
      .update(delivery)
      .set({
        attempts,
        lastAttemptAt: dbNow,
        nextAttemptAt: leaseEnd,
        leasedUntil: leaseEnd,
      })
      .where(eq(delivery.id, job.delivery.id));
    return { ...job, delivery: { ...job.delivery, attempts } };
  });
}
