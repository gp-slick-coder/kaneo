import { useMutation, useQueryClient } from "@tanstack/react-query";
import deleteCustomField from "@/fetchers/custom-field/delete-custom-field";
import { invalidateCustomFieldDefinitions } from "@/lib/invalidate-custom-field-definitions";
import { customFieldsKey } from "@/lib/custom-field-query-keys";

function useDeleteCustomField(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteCustomField,
    onSuccess: (_data, variables) => {
      queryClient.setQueryData(
        customFieldsKey(projectId),
        (existing: Array<{ id: string }> | undefined) => {
          if (!existing) return [];
          return existing.filter((f) => f.id !== variables.id);
        },
      );

      void invalidateCustomFieldDefinitions(queryClient, projectId);
    },
  });
}

export default useDeleteCustomField;
