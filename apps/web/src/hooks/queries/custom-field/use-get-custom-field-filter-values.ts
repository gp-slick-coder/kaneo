import { useQuery } from "@tanstack/react-query";
import getCustomFieldFilterValues from "@/fetchers/custom-field/get-custom-field-filter-values";
import { projectFieldFilterValuesKey } from "@/lib/custom-field-query-keys";

function useGetCustomFieldFilterValues(projectId: string) {
  return useQuery({
    queryKey: projectFieldFilterValuesKey(projectId),
    queryFn: ({ signal }) => getCustomFieldFilterValues({ projectId }, signal),
    enabled: !!projectId,
    refetchOnMount: ({ state }) => state.isInvalidated,
  });
}

export default useGetCustomFieldFilterValues;
