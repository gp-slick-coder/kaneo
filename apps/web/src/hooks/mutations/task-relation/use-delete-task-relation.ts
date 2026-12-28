import { useMutation, useQueryClient } from "@tanstack/react-query";
import deleteTaskRelation from "@/fetchers/task-relation/delete-task-relation";

import { invalidateRelationTaskProject } from "./invalidate-relation-task-project";
import { invalidateTaskRelationList } from "@/lib/invalidate-task-relation-list";

function useDeleteTaskRelation(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTaskRelation,
    onSuccess: (deleted) => {
      void invalidateRelationTaskProject(queryClient, deleted.sourceTaskId);
      if (deleted.relationType === "subtask") {
        void invalidateRelationTaskProject(queryClient, deleted.targetTaskId);
      }
      // Both ends go stale, and only one of them is the task this hook was
      // opened for.
      const endpoints = new Set([
        taskId,
        deleted.sourceTaskId,
        deleted.targetTaskId,
      ]);
      for (const endpoint of endpoints) {
        void invalidateTaskRelationList(queryClient, endpoint);
      }
      // The project-scoped query the list view reads is keyed by neither, and
      // the prefix covers every project a mounted view holds.
      queryClient.invalidateQueries({
        queryKey: ["task-relations", "project"],
      });
    },
  });
}

export default useDeleteTaskRelation;
