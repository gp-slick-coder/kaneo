import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateMyWork } from "@/lib/invalidate-my-work";
import { invalidateProjectFieldValues } from "@/lib/invalidate-project-field-values";
import { invalidateTaskRelationList } from "@/lib/invalidate-task-relation-list";
import createTask, {
  type CreateTaskRequest,
} from "@/fetchers/task/create-task";
import { trackFirstTask } from "@/lib/analytics/activation";
import { WORKSPACE_BOARD_KEY } from "@/lib/workspace-board/update-active-workspace-boards";

function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      title,
      description,
      userId,
      projectId,
      status,
      startDate,
      dueDate,
      priority,
      customFields,
      draftAssetIds,
      recurrence,
      parentTaskId,
      creationId,
      placement,
    }: CreateTaskRequest) =>
      createTask(
        title,
        description,
        projectId,
        userId,
        status,
        startDate ? new Date(startDate) : undefined,
        dueDate ? new Date(dueDate) : undefined,
        priority,
        customFields,
        draftAssetIds,
        recurrence,
        parentTaskId,
        creationId,
        placement,
      ),
    onSuccess: (_data, variables) => {
      invalidateMyWork(queryClient);
      queryClient.invalidateQueries({ queryKey: WORKSPACE_BOARD_KEY });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      trackFirstTask();
      void queryClient.invalidateQueries({
        queryKey: ["tasks", variables.projectId],
      });
      invalidateProjectFieldValues(queryClient, variables.projectId);
      if (variables.parentTaskId) {
        void invalidateTaskRelationList(queryClient, variables.parentTaskId);
        void queryClient.invalidateQueries({
          queryKey: ["task-relations", "project", variables.projectId],
        });
      }
    },
  });
}

export default useCreateTask;
