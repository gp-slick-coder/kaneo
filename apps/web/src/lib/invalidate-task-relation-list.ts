import type { QueryClient } from "@tanstack/react-query";
import { invalidateAfterFetch } from "./invalidate-after-fetch";

// A closed task's links are only marked stale and refetch when it is reopened.
export function invalidateTaskRelationList(
  queryClient: QueryClient,
  taskId: string,
) {
  const queryKey = ["task-relations", taskId];
  // A request still running for a closed task would clear the stale mark with
  // its possibly outdated response, so mark the list again once it lands.
  for (const list of queryClient.getQueryCache().findAll({
    queryKey,
    type: "inactive",
    fetchStatus: "fetching",
  })) {
    invalidateAfterFetch(queryClient, list, "active");
  }
  return queryClient.invalidateQueries({ queryKey });
}
