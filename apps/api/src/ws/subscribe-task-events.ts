import { subscribeToEvent } from "../events";
import {
  getRelationSourceProject,
  getSubtaskParentProjects,
} from "../task/get-subtask-parent-projects";
import type {
  BroadcastMessage,
  ProjectBroadcastMessage,
} from "./broadcast-adapter";
import {
  taskEventMessageType,
  taskEventRefreshHints,
  taskUpdateEvents,
} from "./task-event-mapping";

type TaskEvent = {
  titleChanged?: boolean;
  skipSubtaskParentRefresh?: boolean;
  id: string | undefined;
  projectId: string;
  userId: string;
  initiatorId?: string;
  taskId: string;
  sourceTaskId: string | undefined;
  targetTaskId: string | undefined;
};

type ProjectDelivery = {
  /** Queues a message for the next batched flush. */
  broadcastToProject: (
    projectId: string,
    message: ProjectBroadcastMessage,
    excludeInitiatorId?: string,
  ) => void;
  /** Hands a message to the adapter now and fails if it cannot. */
  publishRequired: (
    message: ProjectBroadcastMessage,
    excludeInitiatorId?: string,
  ) => Promise<void>;
  /** Hands a message to the adapter now, skipping the batch queue. */
  publishNow: (broadcast: BroadcastMessage) => Promise<void> | undefined;
};

/** Turns task, relation and comment events into project broadcasts. */
export function subscribeTaskEvents({
  broadcastToProject,
  publishRequired,
  publishNow,
}: ProjectDelivery) {
  // Include the initiating window: its local mutation refreshes the child project,
  // while it may be displaying a different parent board. Never send child data.
  function refreshParentBoards(
    projects: { projectId: string }[],
    currentProjectId = "",
  ) {
    for (const { projectId } of projects) {
      if (projectId === currentProjectId) continue;
      broadcastToProject(projectId, {
        type: "TASK_RELATION_UPDATED",
        projectId,
        taskId: "",
      });
    }
  }

  subscribeToEvent<{ projects: { projectId: string }[] }>(
    "subtask-parents.refresh",
    async ({ projects }) => {
      refreshParentBoards(projects);
    },
  );

  subscribeToEvent<{
    taskId: string;
    userId: string;
    initiatorId?: string;
    type: string;
    content: string;
    fromProjectId: string;
    fromProjectName: string;
    toProjectId: string;
    toProjectName: string;
    oldStatus: string;
    newStatus: string;
  }>("task.moved", async (data) => {
    const { fromProjectId, initiatorId, toProjectId, taskId } = data;

    broadcastToProject(
      toProjectId,
      { type: "TASK_MOVED", projectId: toProjectId, taskId },
      initiatorId,
    );
    broadcastToProject(
      fromProjectId,
      { type: "TASK_MOVED", projectId: fromProjectId, taskId },
      initiatorId,
    );
    refreshParentBoards(await getSubtaskParentProjects([taskId]), toProjectId);
  });

  subscribeToEvent<{
    projectId: string;
    userId: string;
    initiatorId?: string;
  }>("task-relation.refresh", async (data) => {
    const { projectId, initiatorId } = data;
    if (!projectId) return;

    broadcastToProject(
      projectId,
      {
        type: "TASK_RELATION_UPDATED",
        projectId,
        taskId: "",
        sourceTaskId: undefined,
        targetTaskId: undefined,
      },
      initiatorId,
    );
  });

  // Project-scoped rather than per task: a project move can unassign every task
  // in the project at once, so clients refetch the board once instead of
  // receiving one message per task.
  subscribeToEvent<{
    projectId: string;
    userId: string;
    initiatorId?: string;
  }>("task.bulk_unassigned", async (data) => {
    const { projectId, initiatorId } = data;
    if (!projectId) return;

    broadcastToProject(
      projectId,
      { type: "TASK_UPDATED", projectId, taskId: "" },
      initiatorId,
    );
  });

  for (const eventName of taskUpdateEvents) {
    subscribeToEvent<TaskEvent>(eventName, async (data, options) => {
      const { projectId, initiatorId } = data;
      const taskId = data.taskId;

      if (!projectId || !taskId) return;
      const type = taskEventMessageType(eventName);

      if (eventName === "task.label_deleted") {
        // Cascade deletion waits for this adapter operation rather than growing
        // the ordinary 100ms broadcast queue behind a slow Redis connection.
        await publishNow({
          projectId,
          message: { type, projectId, taskId },
          excludeInitiatorId: initiatorId,
        });
        return;
      }

      const message = {
        type,
        projectId,
        taskId,
        sourceTaskId: data.sourceTaskId,
        targetTaskId: data.targetTaskId,
        ...taskEventRefreshHints(eventName, data.titleChanged),
      };
      if (options?.requireDelivery) await publishRequired(message, initiatorId);
      else broadcastToProject(projectId, message, initiatorId);
      if (
        eventName === "task.status_changed" &&
        !data.skipSubtaskParentRefresh
      ) {
        refreshParentBoards(
          await getSubtaskParentProjects([taskId]),
          projectId,
        );
      } else if (eventName === "task-relation.deleted" && data.sourceTaskId) {
        refreshParentBoards(
          await getRelationSourceProject(data.sourceTaskId),
          projectId,
        );
      }
    });
  }

  subscribeToEvent<{
    projectId: string;
    userId: string;
    tasks: Array<{
      id: string;
      position: number;
      status?: string;
      updatedAt: string;
    }>;
  }>("tasks.reordered", async (data) => {
    broadcastToProject(data.projectId, {
      type: "TASKS_REORDERED",
      projectId: data.projectId,
      tasks: data.tasks,
    });
  });
}
