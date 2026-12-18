import type { ProjectBroadcastMessage } from "./project-message-schema";

export const taskUpdateEvents = [
  "task.created",
  "task.updated",
  "task.deleted",
  "task.status_changed",
  "task.priority_changed",
  "task.unassigned",
  "task.assignee_changed",
  "task.due_date_changed",
  "task.title_changed",
  "task.description_changed",
  "task.custom_field_changed",
  "task.label_assigned",
  "task.label_unassigned",
  "task.label_created",
  "task.labels_updated",
  "task.label_deleted",
  "task-relation.created",
  "task-relation.deleted",
  "comment.created",
  "comment.deleted",
  "comment.updated",
];

export function taskEventMessageType(
  eventName: string,
): Exclude<ProjectBroadcastMessage["type"], "TASKS_REORDERED"> {
  switch (eventName) {
    case "task.created":
      return "TASK_CREATED";
    case "task.deleted":
      return "TASK_DELETED";
    case "task-relation.created":
    case "task-relation.deleted":
      return "TASK_RELATION_UPDATED";
    case "task.label_assigned":
    case "task.label_unassigned":
    case "task.label_created":
    case "task.labels_updated":
    case "task.label_deleted":
      return "TASK_LABEL_UPDATED";
    case "comment.created":
    case "comment.deleted":
    case "comment.updated":
      return "COMMENT_UPDATED";
    default:
      return "TASK_UPDATED";
  }
}

/** Refresh hints a task event adds to its broadcast. */
export function taskEventRefreshHints(
  eventName: string,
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
