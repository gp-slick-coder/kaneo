import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reloadRenumberedWorkspaceBoards } from "@/lib/workspace-board/reload-renumbered-workspace-boards";
import { syncWorkspaceBoardTask } from "@/lib/workspace-board/sync-workspace-board-task";
import updateTaskStatus from "@/fetchers/task/update-task-status";
import type Task from "@/types/task";
import { invalidateUpdatedTask } from "./invalidate-updated-task";

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (task: Task) => updateTaskStatus(task.id, task),
    onSuccess: (updated, variables) => {
      invalidateUpdatedTask(queryClient, variables.id);
      // The server moves the task to the top of its new column.
      const moved = { ...variables, position: updated.position };
      syncWorkspaceBoardTask(queryClient, variables, moved);
      reloadRenumberedWorkspaceBoards(queryClient, moved);
      void queryClient.invalidateQueries({
        queryKey: ["tasks", variables.projectId],
      });
    },
  });
}
