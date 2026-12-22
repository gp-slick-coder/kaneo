import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Prefixes let the API tell app tokens from API keys and session tokens
// before any lookup, and make leaked tokens easy to recognise in scanners.
export const ACCESS_TOKEN_PREFIX = "kaneo_at_";
export const REFRESH_TOKEN_PREFIX = "kaneo_rt_";
export const CLIENT_SECRET_PREFIX = "kaneo_cs_";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
// Each refresh issues a new refresh token, so a connection only ends after
// this long without a single refresh.
export const REFRESH_TOKEN_TTL_MS = 180 * 24 * 60 * 60 * 1000;
// A refresh token used again within this window replaces the pair issued
// from it (the client probably lost the response); later reuse revokes.
export const REFRESH_RETRY_GRACE_MS = 2 * 60 * 1000;

export function newSecretToken(prefix: string): string {
  return `${prefix}${randomBytes(32).toString("base64url")}`;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function matchesHash(value: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashToken(value), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isAppAccessToken(token: string): boolean {
  return token.startsWith(ACCESS_TOKEN_PREFIX);
}
