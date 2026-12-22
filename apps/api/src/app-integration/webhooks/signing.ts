import { createHmac } from "node:crypto";
import { resolveAuthSecret } from "../../utils/auth-secret";

/**
 * Signing secrets are derived from AUTH_SECRET and a per-subscription salt,
 * so none is stored and no extra encryption key is needed. Rotating
 * AUTH_SECRET changes every secret; apps then recreate their subscriptions.
 */
export function appWebhookSecret(subscriptionId: string, salt: string): string {
  const digest = createHmac("sha256", resolveAuthSecret())
    .update(`kaneo-app-webhook:${subscriptionId}:${salt}`)
    .digest("base64url");
  return `whsec_${digest}`;
}

/** `X-Kaneo-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`. */
export function signAppWebhook(
  secret: string,
  timestamp: number,
  body: string,
): string {
  const v1 = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}
