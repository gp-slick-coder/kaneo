import { useQuery } from "@tanstack/react-query";
import getProjectTaskRelations from "@/fetchers/task-relation/get-project-task-relations";

function useGetProjectTaskRelations(projectId: string) {
  const { data, isPending, isPaused, isError, refetch } = useQuery({
    queryKey: ["task-relations", "project", projectId],
    queryFn: ({ signal }) => getProjectTaskRelations(projectId, signal),
    enabled: !!projectId,
    // Reload on every mount. Others can change relations while the project is
    // closed, and nothing invalidates them then, so the app's default would
    // reopen the list on the edges it last saw.
    refetchOnMount: true,
  });

  // During a burst the first request can be cancelled before its replacement
  // starts. Keep the list and calendar waiting for their first set of edges.
  return {
    data,
    isLoading: !!projectId && isPending && !isPaused,
    isError,
    refetch,
  };
}

export default useGetProjectTaskRelations;
