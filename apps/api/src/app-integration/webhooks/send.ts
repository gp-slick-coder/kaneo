import { and, eq, sql } from "drizzle-orm";
import db from "../../database";
import {
  OutboundRequestError,
  sendOutboundRequest,
} from "../../utils/outbound-request";
import { appWebhookDeliveryTable } from "../schema";
import { claimAppWebhookDelivery } from "./claim";
import { pruneAppWebhookDeliveries } from "./prune";
import { isRetryable, retryDelaySeconds } from "./retry-schedule";
import { appWebhookSecret, signAppWebhook } from "./signing";

/** Sends one due delivery. Returns false when none could be taken. */
export async function sendAppWebhookDelivery(
  onClaimed?: () => void,
): Promise<boolean> {
  const job = await claimAppWebhookDelivery();
  if (!job) return false;
  onClaimed?.();
  const { delivery, url, secretSalt } = job;

  let statusCode: number | null = null;
  let errorCode: string | null = null;
  try {
    const body = JSON.stringify(delivery.payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const secret = appWebhookSecret(delivery.subscriptionId, secretSalt);
    statusCode = (await sendOutboundRequest(
      url,
      {
        body,
        headers: {
          "content-type": "application/json",
          "user-agent": "Kaneo-Webhooks/1",
          "x-kaneo-delivery": delivery.id,
          "x-kaneo-event": delivery.event,
          "x-kaneo-timestamp": String(timestamp),
          "x-kaneo-signature": signAppWebhook(secret, timestamp, body),
        },
      },
      { publicDestination: true, readStatus: true, timeoutMs: 10_000 },
    )) as number;
  } catch (error) {
    // Keep neither response bodies nor error texts: both may hold secrets.
    errorCode =
      error instanceof OutboundRequestError ? error.reason : "internal";
    statusCode =
      error instanceof OutboundRequestError ? (error.status ?? null) : null;
  }

  const delay =
    errorCode && isRetryable(errorCode, statusCode)
      ? retryDelaySeconds(delivery.attempts)
      : null;
  await db
    .update(appWebhookDeliveryTable)
    .set({
      state: delay !== null ? "pending" : errorCode ? "failed" : "succeeded",
      statusCode,
      errorCode,
      nextAttemptAt: sql`(clock_timestamp() AT TIME ZONE 'utc') + ${delay ?? 0} * interval '1 second'`,
    })
    .where(
      and(
        eq(appWebhookDeliveryTable.id, delivery.id),
        eq(appWebhookDeliveryTable.state, "pending"),
        eq(appWebhookDeliveryTable.attempts, delivery.attempts),
      ),
    );
  await pruneAppWebhookDeliveries(db, delivery.subscriptionId);
  return true;
}
