import { useMutation, useQueryClient } from "@tanstack/react-query";
import createTaskRelation from "@/fetchers/task-relation/create-task-relation";

import { invalidateRelationTaskProject } from "./invalidate-relation-task-project";
import { invalidateTaskRelationList } from "@/lib/invalidate-task-relation-list";

function useCreateTaskRelation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTaskRelation,
    onSuccess: (_, variables) => {
      void invalidateRelationTaskProject(queryClient, variables.sourceTaskId);
      if (variables.relationType === "subtask") {
        void invalidateRelationTaskProject(queryClient, variables.targetTaskId);
      }
      void invalidateTaskRelationList(queryClient, variables.sourceTaskId);
      void invalidateTaskRelationList(queryClient, variables.targetTaskId);
      // The list view reads relations per project rather than per task, and
      // the mutation does not carry the project the tasks belong to.
      queryClient.invalidateQueries({
        queryKey: ["task-relations", "project"],
      });
    },
  });
}

export default useCreateTaskRelation;
