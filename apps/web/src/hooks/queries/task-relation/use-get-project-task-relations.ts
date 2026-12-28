import { useQuery } from "@tanstack/react-query";
import getProjectTaskRelations from "@/fetchers/task-relation/get-project-task-relations";

function useGetProjectTaskRelations(projectId: string) {
  return useQuery({
    queryKey: ["task-relations", "project", projectId],
    queryFn: () => getProjectTaskRelations(projectId),
    enabled: !!projectId,
    // Reload on every mount. Others can change relations while the project is
    // closed, and nothing invalidates them then, so the app's default would
    // reopen the list on the edges it last saw.
    refetchOnMount: true,
  });
}

export default useGetProjectTaskRelations;
