import type { QueryClient } from "@tanstack/react-query";
import type Task from "@/types/task";
import { isPerTaskRelationQuery } from "./relation-query-keys";

/**
 * Refreshes the details of a project's viewed tasks after live updates may
 * have been missed. Only open tasks refetch now; closed ones do so when they
 * open again. History and custom field values are covered by
 * `reconcileProjectFields`.
 */
export function reconcileCachedTasks(client: QueryClient, projectId: string) {
  const taskIds = new Set(
    client
      .getQueriesData<Task>({ queryKey: ["task"] })
      .filter(([, task]) => task?.projectId === projectId)
      .map(([queryKey]) => queryKey[1]),
  );
  if (taskIds.size === 0) return;
  void client.invalidateQueries({
    predicate: (query) =>
      taskIds.has(query.queryKey[1]) &&
      (["task", "labels", "external-links"].includes(
        String(query.queryKey[0]),
      ) ||
        isPerTaskRelationQuery(query)),
  });
}
