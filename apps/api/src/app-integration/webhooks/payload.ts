import type { AppWebhookEvent } from "./events";

/** Body of one webhook delivery. IDs are always present; `data` varies by event. */
export type AppWebhookPayload = {
  id: string;
  type: AppWebhookEvent;
  createdAt: string;
  workspaceId: string;
  projectId: string;
  taskId: string;
  actorId: string | null;
  data: {
    task?: {
      id: string;
      number: number | null;
      title: string;
      status: string;
      assigneeId: string | null;
    };
    assigneeId?: string | null;
    previousAssigneeId?: string | null;
    oldStatus?: string;
    newStatus?: string;
    comment?: { id: string; content: string };
  };
};
