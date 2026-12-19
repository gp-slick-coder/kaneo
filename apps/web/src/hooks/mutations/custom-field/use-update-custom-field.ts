import { useMutation, useQueryClient } from "@tanstack/react-query";
import updateCustomField, {
  type UpdateCustomFieldRequest,
} from "@/fetchers/custom-field/update-custom-field";
import { invalidateProjectFieldValues } from "@/lib/invalidate-project-field-values";
import { allTaskFieldValuesKey } from "@/lib/task-field-values-key";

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

      // A field edit can rewrite the stored values of many tasks at once.
      invalidateProjectFieldValues(queryClient, projectId);
      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["custom-fields", projectId],
        }),
        queryClient.invalidateQueries({ queryKey: allTaskFieldValuesKey }),
        queryClient.invalidateQueries({ queryKey: ["tasks", projectId] }),
        queryClient.invalidateQueries({ queryKey: ["task"] }),
      ]);
    },
  });
}

export default useUpdateCustomField;
