import { subscribeToEvent } from "../../events";
import { enqueueAppWebhookEvent } from "./enqueue";
import { subscribeAppWebhookLabelEvents } from "./subscribe-label-events";

const actor = (value: unknown) =>
  typeof value === "string" && value ? value : null;

/** Turns internal task events into queued app webhook deliveries. */
export function subscribeAppWebhookEvents(): void {
  subscribeAppWebhookLabelEvents();

  subscribeToEvent("task.created", async (event) => {
    const facts = {
      projectId: event.projectId,
      taskId: event.taskId,
      actorId: actor(event.currentUserId),
    };
    await enqueueAppWebhookEvent({
      ...facts,
      type: "task.created",
      data: {},
    });
    // task.created carries the assignee as userId.
    const assigneeId = actor(event.userId);
    if (assigneeId)
      await enqueueAppWebhookEvent({
        ...facts,
        type: "task.assigned",
        data: { assigneeId, previousAssigneeId: null },
      });
  });

  subscribeToEvent("task.assignee_changed", async (event) => {
    await enqueueAppWebhookEvent({
      type: "task.assigned",
      projectId: event.projectId,
      taskId: event.taskId,
      actorId: actor(event.userId),
      data: {
        assigneeId: actor(event.newAssigneeId),
        previousAssigneeId: actor(event.oldAssignee),
      },
    });
  });

  subscribeToEvent("task.unassigned", async (event) => {
    await enqueueAppWebhookEvent({
      type: "task.unassigned",
      projectId: event.projectId,
      taskId: event.taskId,
      actorId: actor(event.userId),
      data: {
        assigneeId: null,
        previousAssigneeId: actor(event.oldAssignee),
      },
    });
  });

  subscribeToEvent("task.status_changed", async (event) => {
    await enqueueAppWebhookEvent({
      type: "task.status_changed",
      projectId: event.projectId,
      taskId: event.taskId,
      actorId: actor(event.userId),
      data: { oldStatus: event.oldStatus, newStatus: event.newStatus },
    });
  });

  subscribeToEvent("task.deleted", async (event) => {
    await enqueueAppWebhookEvent(
      {
        type: "task.deleted",
        projectId: event.projectId,
        taskId: event.taskId,
        actorId: actor(event.userId),
        data: {},
      },
      { includeTask: false },
    );
  });

  subscribeToEvent("comment.created", async (event) => {
    await enqueueAppWebhookEvent({
      type: "comment.created",
      projectId: event.projectId,
      taskId: event.taskId,
      actorId: actor(event.userId),
      data: { comment: { id: event.id, content: event.content ?? "" } },
    });
  });
}
