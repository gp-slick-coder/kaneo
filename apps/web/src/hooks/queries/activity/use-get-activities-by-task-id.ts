import { useQuery } from "@tanstack/react-query";
import getActivitesByTaskId from "@/fetchers/activity/get-activites-by-task-id";

function useGetActivitiesByTaskId(
  taskId: string | undefined,
  refreshWhileVisible = false,
  limit?: number,
) {
  return useQuery({
    queryKey:
      limit === undefined
        ? ["activities", taskId]
        : ["activities", taskId, { limit }],
    queryFn: () => {
      if (!taskId) {
        return [];
      }
      return getActivitesByTaskId({ taskId, limit });
    },
    enabled: !!taskId,
    // Opening a task checks for entries that no live update announced. The task
    // page mounts this query twice, so data a few seconds old counts as fresh.
    refetchOnMount: refreshWhileVisible ? "always" : true,
    staleTime: 5_000,
    refetchInterval: refreshWhileVisible ? 30_000 : false,
    refetchOnWindowFocus: refreshWhileVisible ? "always" : false,
  });
}

export default useGetActivitiesByTaskId;
