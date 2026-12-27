import { and, eq, notInArray, type SQL } from "drizzle-orm";
import db from "../database";
import { integrationTable } from "../database/schema";
import { subscribeToEvent } from "../events";
import { activeIntegrationCondition } from "./active-integration-condition";
import { descriptionNotificationTypes } from "./description-notifications/target";
import { initializeForkEventSubscriptions } from "./fork-registry";
import { reconcileProjectSync, reconcileTaskSync } from "./sync/reconcile";
import type {
  IntegrationPlugin,
  TaskEvent,
  TaskEventHandler,
  TaskAssigneeChangedEvent,
  TaskCommentCreatedEvent,
  TaskCreatedEvent,
  TaskDeletedEvent,
  TaskDescriptionChangedEvent,
  TaskDueDateChangedEvent,
  TaskMovedEvent,
  TaskPriorityChangedEvent,
  TaskStatusChangedEvent,
  TaskTitleChangedEvent,
  TaskUnassignedEvent,
} from "./types";

const plugins = new Map<string, IntegrationPlugin>();
let eventSubscriptionsInitialized = false;

export function registerPlugin(plugin: IntegrationPlugin): void {
  if (plugins.has(plugin.type)) {
    throw new Error(`Plugin ${plugin.type} already registered`);
  }
  plugins.set(plugin.type, plugin);
}

export function getPlugin(type: string): IntegrationPlugin | undefined {
  return plugins.get(type);
}

export function taskBroadcaster<T extends TaskEvent>(
  eventType: string,
  selectHandler: (plugin: IntegrationPlugin) => TaskEventHandler<T> | undefined,
  filter?: SQL,
) {
  return async (event: T) => {
    const integrations = await db.query.integrationTable.findMany({
      columns: { id: true, type: true, projectId: true, config: true },
      where: and(
        eq(integrationTable.projectId, event.projectId),
        activeIntegrationCondition(),
        filter,
      ),
    });

    for (const integration of integrations) {
      if (
        "sourceIntegrationId" in event &&
        integration.id === event.sourceIntegrationId
      )
        continue;
      const plugin = getPlugin(integration.type);
      if (!plugin) continue;
      const handler = selectHandler(plugin);
      if (!handler) continue;

      try {
        await handler(event, {
          integrationId: integration.id,
          projectId: integration.projectId,
          config: JSON.parse(integration.config),
        });
      } catch {
        // Parser and provider errors can include credentials or private content.
        console.error("Integration delivery failed", {
          integrationId: integration.id,
          type: plugin.type,
          eventType,
        });
      }
    }
  };
}

const broadcastTaskCreated = taskBroadcaster<TaskCreatedEvent>(
  "task.created",
  (plugin) => plugin.onTaskCreated,
);
export const broadcastTaskStatusChanged =
  taskBroadcaster<TaskStatusChangedEvent>(
    "task.status_changed",
    (plugin) => plugin.onTaskStatusChanged,
  );
const broadcastTaskPriorityChanged = taskBroadcaster<TaskPriorityChangedEvent>(
  "task.priority_changed",
  (plugin) => plugin.onTaskPriorityChanged,
);
export const broadcastTaskTitleChanged = taskBroadcaster<TaskTitleChangedEvent>(
  "task.title_changed",
  (plugin) => plugin.onTaskTitleChanged,
);
export const broadcastTaskDescriptionChanged =
  taskBroadcaster<TaskDescriptionChangedEvent>(
    "task.description_changed",
    (plugin) => plugin.onTaskDescriptionChanged,
    // Chat and webhook notifications were queued in the save transaction.
    notInArray(integrationTable.type, descriptionNotificationTypes),
  );
const broadcastTaskCommentCreated = taskBroadcaster<TaskCommentCreatedEvent>(
  "comment.created",
  (plugin) => plugin.onTaskCommentCreated,
);
const broadcastTaskDeleted = taskBroadcaster<TaskDeletedEvent>(
  "task.deleted",
  (plugin) => plugin.onTaskDeleted,
);
const broadcastTaskMoved = taskBroadcaster<TaskMovedEvent>(
  "task.moved",
  (plugin) => plugin.onTaskMoved,
);
const broadcastTaskDueDateChanged = taskBroadcaster<TaskDueDateChangedEvent>(
  "task.due_date_changed",
  (plugin) => plugin.onTaskDueDateChanged,
);
const broadcastTaskAssigneeChanged = taskBroadcaster<TaskAssigneeChangedEvent>(
  "task.assignee_changed",
  (plugin) => plugin.onTaskAssigneeChanged,
);
const broadcastTaskUnassigned = taskBroadcaster<TaskUnassignedEvent>(
  "task.unassigned",
  (plugin) => plugin.onTaskUnassigned,
);

export function initializeEventSubscriptions(): void {
  if (eventSubscriptionsInitialized) return;

  // Forward only each integration event's fields, never the full internal payload.
  subscribeToEvent("task.created", (data) =>
    broadcastTaskCreated({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId,
      currentUserId: data.currentUserId,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: data.status,
      number: data.number,
    }),
  );
  // Task change events may lack an actor, which means nobody in particular,
  // and some allow a missing old or new value. Integrations expect null.
  subscribeToEvent("task.status_changed", (data) =>
    broadcastTaskStatusChanged({
      sourceIntegrationId: data.sourceIntegrationId,
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      oldStatus: data.oldStatus,
      newStatus: data.newStatus,
      title: data.title,
    }),
  );
  subscribeToEvent("task.priority_changed", (data) =>
    broadcastTaskPriorityChanged({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      oldPriority: data.oldPriority ?? null,
      newPriority: data.newPriority ?? null,
      title: data.title,
    }),
  );
  subscribeToEvent("task.title_changed", (data) =>
    broadcastTaskTitleChanged({
      sourceIntegrationId: data.sourceIntegrationId,
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      oldTitle: data.oldTitle,
      newTitle: data.newTitle,
    }),
  );
  subscribeToEvent("task.description_changed", (data) =>
    broadcastTaskDescriptionChanged({
      sourceIntegrationId: data.sourceIntegrationId,
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      oldDescription: data.oldDescription ?? null,
      newDescription: data.newDescription ?? null,
    }),
  );
  subscribeToEvent("comment.created", (data) =>
    broadcastTaskCommentCreated({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      comment: data.comment,
    }),
  );
  subscribeToEvent("task.deleted", (data) =>
    broadcastTaskDeleted({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      title: data.title,
    }),
  );
  subscribeToEvent("task.moved", (data) =>
    broadcastTaskMoved({
      taskId: data.taskId,
      projectId: data.toProjectId,
      userId: data.userId,
      fromProjectId: data.fromProjectId,
      fromProjectName: data.fromProjectName,
      toProjectId: data.toProjectId,
      toProjectName: data.toProjectName,
      oldStatus: data.oldStatus,
      newStatus: data.newStatus,
    }),
  );
  subscribeToEvent("task.due_date_changed", (data) =>
    broadcastTaskDueDateChanged({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      title: data.title,
      oldDueDate: data.oldDueDate ?? null,
      newDueDate: data.newDueDate ?? null,
      oldDueDateTimeZone: data.oldDueDateTimeZone,
      newDueDateTimeZone: data.newDueDateTimeZone,
    }),
  );
  subscribeToEvent("task.assignee_changed", async (data) => {
    if (!data.newAssigneeId) return;
    await broadcastTaskAssigneeChanged({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      title: data.title,
      oldAssignee: data.oldAssignee ?? null,
      newAssignee: data.newAssignee,
      newAssigneeId: data.newAssigneeId,
    });
  });
  subscribeToEvent("task.unassigned", (data) =>
    broadcastTaskUnassigned({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId ?? null,
      title: data.title,
    }),
  );

  initializeForkEventSubscriptions();

  for (const event of [
    "task.label_created",
    "task.label_deleted",
    "task.label_assigned",
    "task.label_unassigned",
    "task.labels_updated",
  ] as const) {
    subscribeToEvent(event, async (data) => {
      // A label change without a task has nothing to sync.
      if (!data.taskId) return;
      await reconcileTaskSync(data.projectId, data.taskId);
    });
  }
  subscribeToEvent("task.moved", async (data) => {
    await reconcileTaskSync(data.toProjectId, data.taskId, undefined, {
      includeLegacyGithub: true,
    });
  });
  for (const event of [
    "integration.sync_rules_changed",
    "integration.sync_labels_changed",
  ] as const) {
    subscribeToEvent(event, (data) =>
      reconcileProjectSync(data.projectId, data.integrationId),
    );
  }

  eventSubscriptionsInitialized = true;
}
