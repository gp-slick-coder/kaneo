import { randomBytes } from "node:crypto";
import { createId } from "@paralleldrive/cuid2";
import { and, count, desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { validateWebhookUrl } from "../../admin/webhooks/validate-webhook-url";
import db from "../../database";
import type { AppGrant } from "../oauth/app-grant";
import {
  appWebhookDeliveryTable,
  appWebhookSubscriptionTable,
} from "../schema";
import type { AppWebhookEvent } from "./events";
import { APP_WEBHOOK_LOG_SIZE } from "./prune";
import { appWebhookSecret } from "./signing";

const MAX_SUBSCRIPTIONS_PER_CONNECTION = 10;

type Subscription = typeof appWebhookSubscriptionTable.$inferSelect;

function publicSubscription(row: Subscription) {
  return {
    id: row.id,
    url: row.url,
    events: row.events,
    workspaceId: row.workspaceId,
    createdAt: row.createdAt,
  };
}

const ownSubscription = (grant: AppGrant, id: string) =>
  and(
    eq(appWebhookSubscriptionTable.id, id),
    eq(appWebhookSubscriptionTable.grantId, grant.grantId),
  );

export async function createAppWebhook(
  grant: AppGrant,
  input: { url: string; events: AppWebhookEvent[] },
) {
  const url = await validateWebhookUrl(input.url);
  const [existing] = await db
    .select({ total: count() })
    .from(appWebhookSubscriptionTable)
    .where(eq(appWebhookSubscriptionTable.grantId, grant.grantId));
  if ((existing?.total ?? 0) >= MAX_SUBSCRIPTIONS_PER_CONNECTION)
    throw new HTTPException(409, {
      message: `A connection can have at most ${MAX_SUBSCRIPTIONS_PER_CONNECTION} webhook subscriptions`,
    });
  const id = createId();
  const secretSalt = randomBytes(16).toString("base64url");
  const [row] = await db
    .insert(appWebhookSubscriptionTable)
    .values({
      id,
      grantId: grant.grantId,
      workspaceId: grant.workspaceId,
      url,
      events: [...new Set(input.events)],
      secretSalt,
    })
    .returning();
  if (!row) throw new Error("Webhook subscription insert failed");
  return {
    ...publicSubscription(row),
    secret: appWebhookSecret(row.id, secretSalt),
  };
}

export async function listAppWebhooks(grant: AppGrant) {
  const rows = await db
    .select()
    .from(appWebhookSubscriptionTable)
    .where(eq(appWebhookSubscriptionTable.grantId, grant.grantId))
    .orderBy(appWebhookSubscriptionTable.createdAt);
  return rows.map(publicSubscription);
}

export async function deleteAppWebhook(grant: AppGrant, id: string) {
  const deleted = await db
    .delete(appWebhookSubscriptionTable)
    .where(ownSubscription(grant, id))
    .returning({ id: appWebhookSubscriptionTable.id });
  if (!deleted.length)
    throw new HTTPException(404, { message: "Webhook subscription not found" });
}

export async function listAppWebhookDeliveries(grant: AppGrant, id: string) {
  const [subscription] = await db
    .select({ id: appWebhookSubscriptionTable.id })
    .from(appWebhookSubscriptionTable)
    .where(ownSubscription(grant, id))
    .limit(1);
  if (!subscription)
    throw new HTTPException(404, { message: "Webhook subscription not found" });
  const delivery = appWebhookDeliveryTable;
  return db
    .select({
      id: delivery.id,
      event: delivery.event,
      state: delivery.state,
      attempts: delivery.attempts,
      statusCode: delivery.statusCode,
      errorCode: delivery.errorCode,
      createdAt: delivery.createdAt,
      lastAttemptAt: delivery.lastAttemptAt,
      nextAttemptAt: delivery.nextAttemptAt,
    })
    .from(delivery)
    .where(eq(delivery.subscriptionId, id))
    .orderBy(desc(delivery.createdAt), desc(delivery.id))
    .limit(APP_WEBHOOK_LOG_SIZE);
}
