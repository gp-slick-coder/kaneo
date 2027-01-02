// Previews share each installation's GitHub rate limit with issue sync, so they
// stop early and leave the rest of it to sync.
export const PREVIEW_RATE_RESERVE = 1000;

const pausedUntil = new Map<number, number>();

export function noteRateLimit(
  installationId: number,
  headers: Record<string, unknown> | undefined,
) {
  const remaining = Number(headers?.["x-ratelimit-remaining"] ?? Number.NaN);
  const reset = Number(headers?.["x-ratelimit-reset"] ?? Number.NaN);
  if (remaining < PREVIEW_RATE_RESERVE && Number.isFinite(reset)) {
    pausedUntil.set(installationId, reset * 1000);
  }
}

/** A failed request costs quota too, and its answer says how much is left. */
export function noteFailedRequest(installationId: number, error: unknown) {
  noteRateLimit(
    installationId,
    (error as { response?: { headers?: Record<string, unknown> } }).response
      ?.headers,
  );
}

export function previewsPaused(installationId: number) {
  return (pausedUntil.get(installationId) ?? 0) > Date.now();
}

export function resetRateReserve() {
  pausedUntil.clear();
}
