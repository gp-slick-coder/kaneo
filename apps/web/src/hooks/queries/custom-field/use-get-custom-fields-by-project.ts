import { useQuery } from "@tanstack/react-query";
import getCustomFieldsByProject from "@/fetchers/custom-field/get-custom-fields-by-project";
import { customFieldsKey } from "@/lib/custom-field-query-keys";

function useGetCustomFieldsByProject(projectId: string) {
  return useQuery({
    queryKey: customFieldsKey(projectId),
    queryFn: () => getCustomFieldsByProject({ projectId }),
    enabled: !!projectId,
  });
}

export default useGetCustomFieldsByProject;
