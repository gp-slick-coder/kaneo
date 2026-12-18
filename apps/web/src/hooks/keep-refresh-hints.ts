import type { ProjectBroadcastMessage } from "@kaneo/libs";

// Hints that ask clients to refetch more than the task itself. Coalescing
// keeps the latest message, so a hint from an earlier one must survive.
// The API keeps the same list in apps/api/src/ws/keep-refresh-hints.ts.
export const STICKY_REFRESH_HINTS = [
  "linksChanged",
  "taskTitleChanged",
  "customFieldsChanged",
] as const satisfies ReadonlyArray<keyof ProjectBroadcastMessage>;

export function keepRefreshHints(
  previous: ProjectBroadcastMessage | undefined,
  next: ProjectBroadcastMessage,
): ProjectBroadcastMessage {
  const merged = { ...next };
  for (const hint of STICKY_REFRESH_HINTS)
    if (previous?.[hint]) merged[hint] = true;
  return merged;
}
