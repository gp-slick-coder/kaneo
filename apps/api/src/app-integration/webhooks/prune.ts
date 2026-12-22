import { sql } from "drizzle-orm";
import type { DbOrTx } from "../../project-access/db-or-tx";

export const APP_WEBHOOK_LOG_SIZE = 100;

/** Keeps the newest finished deliveries per subscription; queued ones stay. */
export async function pruneAppWebhookDeliveries(
  database: DbOrTx,
  subscriptionId: string,
) {
  await database.execute(sql`
    DELETE FROM app_webhook_delivery
    WHERE subscription_id = ${subscriptionId} AND state <> 'pending'
      AND id NOT IN (
        SELECT id FROM app_webhook_delivery
        WHERE subscription_id = ${subscriptionId} AND state <> 'pending'
        ORDER BY created_at DESC, id DESC LIMIT ${APP_WEBHOOK_LOG_SIZE}
      )
  `);
}
