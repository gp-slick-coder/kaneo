import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { getDescriptionMatches } from "@/fetchers/task/get-description-matches";
import type { ProjectWithTasks } from "@/types/project";

export function useDescriptionMatches(
  projectId: string,
  project: ProjectWithTasks | null | undefined,
  textQuery: string,
) {
  const query = textQuery.trim().toLowerCase();
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timeout);
  }, [query]);
  const needed =
    project?.id === projectId &&
    !!query &&
    [
      ...project.columns.flatMap((column) => column.tasks),
      ...(project.plannedTasks ?? []),
      ...(project.archivedTasks ?? []),
    ].some((task) => task.descriptionDeferred);
  const result = useQuery({
    // Board mutations already invalidate this project prefix, including edits,
    // imports and websocket events whose omitted text is unchanged in the cache.
    queryKey: ["tasks", projectId, "description-matches", query],
    queryFn: ({ signal }) => getDescriptionMatches(projectId, query, signal),
    enabled: needed && query === debouncedQuery,
    retry: false,
    refetchInterval: needed && query === debouncedQuery ? 30000 : false,
  });
  const ids = useMemo(
    () => new Set(needed ? result.data : []),
    [needed, result.data],
  );
  const isLoading = needed && (query !== debouncedQuery || result.isFetching);
  return {
    ids,
    isLoading,
    // A refetch keeps the previous matches; only then is `ids` still complete.
    isPending: isLoading && result.data === undefined,
    isError: needed && result.isError,
    retry: result.refetch,
  };
}
