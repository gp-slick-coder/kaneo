import type { ProjectBroadcastMessage } from "./project-message-schema";

type TaskMessageType = Exclude<
  ProjectBroadcastMessage["type"],
  "TASKS_REORDERED"
>;

// The only list of forwarded task events; each names its message type.
const TASK_EVENT_TYPES = {
  "task.created": "TASK_CREATED",
  "task.updated": "TASK_UPDATED",
  "task.deleted": "TASK_DELETED",
  "task.status_changed": "TASK_UPDATED",
  "task.priority_changed": "TASK_UPDATED",
  "task.unassigned": "TASK_UPDATED",
  "task.assignee_changed": "TASK_UPDATED",
  "task.due_date_changed": "TASK_UPDATED",
  "task.title_changed": "TASK_UPDATED",
  "task.description_changed": "TASK_UPDATED",
  "task.custom_field_changed": "TASK_UPDATED",
  "task.label_assigned": "TASK_LABEL_UPDATED",
  "task.label_unassigned": "TASK_LABEL_UPDATED",
  "task.label_created": "TASK_LABEL_UPDATED",
  "task.labels_updated": "TASK_LABEL_UPDATED",
  "task.label_deleted": "TASK_LABEL_UPDATED",
  "task-relation.created": "TASK_RELATION_UPDATED",
  "task-relation.deleted": "TASK_RELATION_UPDATED",
  "comment.created": "COMMENT_UPDATED",
  "comment.deleted": "COMMENT_UPDATED",
  "comment.updated": "COMMENT_UPDATED",
} as const satisfies Record<string, TaskMessageType>;

export type TaskUpdateEvent = keyof typeof TASK_EVENT_TYPES;

export const taskUpdateEvents = Object.keys(
  TASK_EVENT_TYPES,
) as TaskUpdateEvent[];

export function taskEventMessageType(
  eventName: TaskUpdateEvent,
): TaskMessageType {
  return TASK_EVENT_TYPES[eventName];
}

/** Refresh hints a task event adds to its broadcast. */
export function taskEventRefreshHints(
  eventName: TaskUpdateEvent,
  titleChanged?: boolean,
): Pick<ProjectBroadcastMessage, "taskTitleChanged" | "customFieldsChanged"> {
  return {
    ...(eventName === "task.title_changed" || titleChanged
      ? { taskTitleChanged: true }
      : {}),
    ...(eventName === "task.custom_field_changed"
      ? { customFieldsChanged: true }
      : {}),
  };
}
