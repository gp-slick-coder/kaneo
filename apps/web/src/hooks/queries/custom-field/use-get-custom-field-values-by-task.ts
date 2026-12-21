import { useQuery } from "@tanstack/react-query";
import getCustomFieldValuesByTask from "@/fetchers/custom-field/get-custom-field-values-by-task";
import { taskFieldValuesKey } from "@/lib/custom-field-query-keys";

function useGetCustomFieldValuesByTask(taskId: string) {
  return useQuery({
    queryKey: taskFieldValuesKey(taskId),
    queryFn: () => getCustomFieldValuesByTask({ taskId }),
    enabled: !!taskId,
    refetchOnMount: true,
  });
}

export default useGetCustomFieldValuesByTask;
