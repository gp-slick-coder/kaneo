import { useIsFetching, useQueryClient } from "@tanstack/react-query";

/** Whether a board's first load is still bringing in task pages. */
export function useIsLoadingBoardPages(projectId: string | undefined) {
  const queryClient = useQueryClient();
  const queryKey = ["tasks", projectId];
  const isFetching = useIsFetching({ queryKey, exact: true }) > 0;
  return isFetching && queryClient.getQueryData(queryKey) === undefined;
}
