import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateCustomField, {
  type UpdateCustomFieldRequest,
} from "@/fetchers/custom-field/update-custom-field";
import { invalidateCustomFieldDefinitions } from "@/lib/invalidate-custom-field-definitions";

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
        ["custom-fields", projectId],
        (existing: Array<typeof updated> | undefined) =>
          existing?.map((field) => (field.id === updated.id ? updated : field)),
      );

      return invalidateCustomFieldDefinitions(queryClient, projectId);
    },
  });
}

export default useUpdateCustomField;
