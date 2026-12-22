import { and, asc, eq, lte, sql } from "drizzle-orm";
import db from "../../database";
import {
  appWebhookDeliveryTable,
  appWebhookSubscriptionTable,
} from "../schema";
import { pruneAppWebhookDeliveries } from "./prune";
import { MAX_APP_WEBHOOK_ATTEMPTS } from "./retry-schedule";

const dbNow = sql`(clock_timestamp() AT TIME ZONE 'utc')`;

/**
 * Takes the next due delivery. The attempt counter and a two-minute lease are
 * committed before sending, so another API instance (or a crash) cannot send
 * the same attempt twice and a lost worker's job is picked up later.
 */
export async function claimAppWebhookDelivery() {
  const delivery = appWebhookDeliveryTable;
  const subscription = appWebhookSubscriptionTable;
  return db.transaction(async (tx) => {
    const [job] = await tx
      .select({
        delivery,
        url: subscription.url,
        secretSalt: subscription.secretSalt,
      })
      .from(delivery)
      .innerJoin(subscription, eq(delivery.subscriptionId, subscription.id))
      .where(
        and(eq(delivery.state, "pending"), lte(delivery.nextAttemptAt, dbNow)),
      )
      .orderBy(asc(delivery.nextAttemptAt), asc(delivery.id))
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
        lastAttemptAt: dbNow,
        nextAttemptAt: sql`${dbNow} + interval '2 minutes'`,
      })
      .where(eq(delivery.id, job.delivery.id));
    return { ...job, delivery: { ...job.delivery, attempts } };
  });
}
