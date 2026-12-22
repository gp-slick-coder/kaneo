export const APP_WEBHOOK_EVENTS = [
  "task.created",
  "task.assigned",
  "task.unassigned",
  "task.status_changed",
  "task.deleted",
  "comment.created",
] as const;

export type AppWebhookEvent = (typeof APP_WEBHOOK_EVENTS)[number];
