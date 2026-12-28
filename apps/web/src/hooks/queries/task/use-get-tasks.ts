import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBoardProgress } from "./board-progress";
import { tasksQueryOptions } from "./tasks-query-options";

export function useGetTasks(
  projectId: string,
  { refetchOnMount = true }: { refetchOnMount?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const progress = useBoardProgress(projectId);
  const query = useQuery({
    ...tasksQueryOptions(queryClient, projectId),
    // Opting out still reloads a list that was invalidated while closed.
    refetchOnMount: refetchOnMount || (({ state }) => state.isInvalidated),
    refetchOnWindowFocus: true,
    enabled: !!projectId,
  });
  return {
    ...query,
    data: query.data ?? (query.isFetching ? progress : undefined),
  };
}
