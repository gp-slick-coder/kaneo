export const APP_SCOPES = [
  "tasks:read",
  "tasks:write",
  "comments:write",
  "webhooks:write",
] as const;

export type AppScope = (typeof APP_SCOPES)[number];

/**
 * Parses a space-separated OAuth scope string. An omitted scope requests all
 * scopes; an unknown one makes the request invalid (null).
 */
export function parseScopes(raw: string | undefined): AppScope[] | null {
  const requested = (raw ?? "").split(" ").filter(Boolean);
  if (requested.length === 0) return [...APP_SCOPES];
  if (
    requested.some(
      (scope) => !(APP_SCOPES as readonly string[]).includes(scope),
    )
  )
    return null;
  return APP_SCOPES.filter((scope) => requested.includes(scope));
}
