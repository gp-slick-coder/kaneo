import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateCustomField, {
  type UpdateCustomFieldRequest,
} from "@/fetchers/custom-field/update-custom-field";
import { invalidateCustomFieldDefinitions } from "@/lib/invalidate-custom-field-definitions";
import { customFieldsKey } from "@/lib/custom-field-query-keys";

function useUpdateCustomField(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: UpdateCustomFieldRequest;
    }) => updateCustomField(id, data),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        customFieldsKey(projectId),
        (existing: Array<typeof updated> | undefined) =>
          existing?.map((field) => (field.id === updated.id ? updated : field)),
      );

      return invalidateCustomFieldDefinitions(queryClient, projectId);
    },
  });
}

export default useUpdateCustomField;
