import type { QueryClient } from "@tanstack/react-query";
import { invalidateAfterFetch } from "./invalidate-after-fetch";

// A closed task's links are only marked stale and refetch when it is reopened.
export function invalidateTaskRelationList(
  queryClient: QueryClient,
  taskId: string,
) {
  const queryKey = ["task-relations", taskId];
  // A running request may return outdated links: a first load is reused, and a
  // closed list's refetch clears the stale mark. Invalidate again once it lands.
  for (const list of queryClient.getQueryCache().findAll({
    queryKey,
    fetchStatus: "fetching",
  })) {
    invalidateAfterFetch(queryClient, list, "active");
  }
  return queryClient.invalidateQueries({ queryKey });
}
