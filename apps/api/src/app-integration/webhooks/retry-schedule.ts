// Seconds to wait after a failed attempt (index = attempts so far - 1).
// Eight attempts span about 21 hours.
export const APP_WEBHOOK_RETRY_DELAYS = [
  10,
  60,
  5 * 60,
  30 * 60,
  2 * 60 * 60,
  6 * 60 * 60,
  12 * 60 * 60,
] as const;

export const MAX_APP_WEBHOOK_ATTEMPTS = APP_WEBHOOK_RETRY_DELAYS.length + 1;

export function retryDelaySeconds(attempts: number): number | null {
  return attempts < MAX_APP_WEBHOOK_ATTEMPTS
    ? (APP_WEBHOOK_RETRY_DELAYS[attempts - 1] ?? null)
    : null;
}

/** Network errors, timeouts, 408, 429 and 5xx are worth another try. */
export function isRetryable(
  errorCode: string | null,
  statusCode: number | null,
): boolean {
  if (errorCode === "network" || errorCode === "timeout") return true;
  if (errorCode !== "http") return false;
  return statusCode === 408 || statusCode === 429 || (statusCode ?? 0) >= 500;
}
