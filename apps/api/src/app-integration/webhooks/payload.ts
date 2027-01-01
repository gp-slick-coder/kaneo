import type { AppWebhookEvent } from "./events";

/** The details each event always carries, besides the task itself. */
type AppWebhookEventData = {
  "task.created": Record<never, never>;
  "task.assigned": {
    assigneeId: string | null;
    previousAssigneeId: string | null;
  };
  "task.unassigned": { assigneeId: null; previousAssigneeId: string | null };
  "task.status_changed": { oldStatus: string; newStatus: string };
  "task.deleted": Record<never, never>;
  // The app reads the labels with GET /label/task/{taskId}.
  "task.labels_changed": Record<never, never>;
  "comment.created": { comment: { id: string; content: string } };
};

export type AppWebhookTask = {
  id: string;
  number: number | null;
  title: string;
  status: string;
  assigneeId: string | null;
};

/** Body of one webhook delivery. IDs are always present; `data` varies by event. */
export type AppWebhookPayload = {
  [Type in AppWebhookEvent]: {
    id: string;
    type: Type;
    createdAt: string;
    workspaceId: string;
    projectId: string;
    taskId: string;
    actorId: string | null;
    // Deleted tasks can't be loaded any more, so they come without `task`.
    data: AppWebhookEventData[Type] & { task?: AppWebhookTask };
  };
}[AppWebhookEvent];

// Distributes over the events, so each type keeps its own data.
type WithoutDeliveryFields<Payload> = Payload extends AppWebhookPayload
  ? Omit<Payload, "id" | "createdAt" | "workspaceId">
  : never;

/** What an event has to provide; queuing it adds the rest of the payload. */
export type AppWebhookFacts = WithoutDeliveryFields<AppWebhookPayload>;
