import type { Query, QueryClient } from "@tanstack/react-query";
import type Task from "@/types/task";
import { isPerTaskRelationQuery } from "./relation-query-keys";

/**
 * Refreshes the details of a project's viewed tasks after live updates may
 * have been missed. Only open tasks refetch now; closed ones do so when they
 * open again. History and custom field values are covered by
 * `reconcileTaskFieldDetails`.
 */
export function reconcileCachedTasks(
  client: QueryClient,
  projectId: string,
  mode: "recovery" | "poll" = "recovery",
) {
  const taskIds = new Set(
    client
      .getQueriesData<Task>({ queryKey: ["task"] })
      .filter(([, task]) => task?.projectId === projectId)
      .map(([queryKey]) => queryKey[1]),
  );
  if (taskIds.size === 0) return;
  const refresh = (
    matches: (query: Query) => boolean,
    cancelRefetch: boolean,
  ) =>
    void client.invalidateQueries(
      {
        predicate: (query) => taskIds.has(query.queryKey[1]) && matches(query),
      },
      { cancelRefetch },
    );
  // `reconcileProjectTaskDetails` restarts outdated task and relation reads,
  // so a running one is joined rather than started a second time.
  refresh(
    (query) => query.queryKey[0] === "task" || isPerTaskRelationQuery(query),
    false,
  );
  // Nothing else restarts these reads. A poll still lets a slow one finish.
  refresh(
    (query) =>
      query.queryKey[0] === "labels" || query.queryKey[0] === "external-links",
    mode === "recovery",
  );
}
