import { useQuery } from "@tanstack/react-query";
import getCustomFieldValuesByProject from "@/fetchers/custom-field/get-custom-field-values-by-project";
import { projectFieldValuesKey } from "@/lib/custom-field-query-keys";

export type CustomFieldValue = {
  id: string;
  taskId: string;
  fieldId: string;
  value: string | null;
  fieldName: string;
  fieldPosition: number;
  fieldType: string;
  fieldOptions: unknown;
};

function useGetCustomFieldValuesByProject(projectId: string) {
  return useQuery<CustomFieldValue[]>({
    queryKey: projectFieldValuesKey(projectId),
    queryFn: ({ signal }) =>
      getCustomFieldValuesByProject({ projectId }, signal),
    enabled: Boolean(projectId),
    refetchOnMount: ({ state }) => state.isInvalidated,
  });
}

export default useGetCustomFieldValuesByProject;
