import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateCustomFieldRequest } from "@/fetchers/custom-field/create-custom-field";
import createCustomField from "@/fetchers/custom-field/create-custom-field";
import { invalidateCustomFieldDefinitions } from "@/lib/invalidate-custom-field-definitions";
import { customFieldsKey } from "@/lib/custom-field-query-keys";

function useCreateCustomField() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createCustomField,
    onSuccess: (created, variables: CreateCustomFieldRequest) => {
      queryClient.setQueryData(
        customFieldsKey(variables.projectId),
        (existing: Array<typeof created> | undefined) => {
          if (!existing) return [created];
          return [...existing, created];
        },
      );

      void invalidateCustomFieldDefinitions(queryClient, variables.projectId);
    },
  });
}

export default useCreateCustomField;
