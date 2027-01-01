export const APP_WEBHOOK_EVENTS = [
  "task.created",
  "task.assigned",
  "task.unassigned",
  "task.status_changed",
  "task.deleted",
  "task.labels_changed",
  "comment.created",
] as const;

export type AppWebhookEvent = (typeof APP_WEBHOOK_EVENTS)[number];
