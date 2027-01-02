import { and, eq, sql } from "drizzle-orm";
import db, { schema } from "../../database";
import { subscribeToEvent } from "../../events";
import { appWebhookSubscriptionTable } from "../schema";
import { enqueueAppWebhookEvent } from "./enqueue";

const enqueueLabelsChanged = (
  projectId: string,
  taskId: string,
  actorId: string | null,
) =>
  enqueueAppWebhookEvent({
    type: "task.labels_changed",
    projectId,
    taskId,
    actorId,
    data: {},
  });

async function hasLabels(taskId: string) {
  const [label] = await db
    .select({ id: schema.labelTable.id })
    .from(schema.labelTable)
    .where(eq(schema.labelTable.taskId, taskId))
    .limit(1);
  return Boolean(label);
}

// A renamed workspace label can sit on thousands of tasks, so they are only
// looked up when some app in the workspace wants to hear about it.
async function enqueueForRenamedLabel(
  workspaceId: string,
  labelId: string,
  actorId: string | null,
) {
  const [subscription] = await db
    .select({ id: appWebhookSubscriptionTable.id })
    .from(appWebhookSubscriptionTable)
    .where(
      and(
        eq(appWebhookSubscriptionTable.workspaceId, workspaceId),
        sql`'task.labels_changed' = ANY(${appWebhookSubscriptionTable.events})`,
      ),
    )
    .limit(1);
  if (!subscription) return;
  const tasks = await db
    .select({
      projectId: schema.taskTable.projectId,
      taskId: schema.taskTable.id,
    })
    .from(schema.labelTable)
    .innerJoin(
      schema.taskTable,
      eq(schema.taskTable.id, schema.labelTable.taskId),
    )
    .where(
      and(
        eq(schema.labelTable.workspaceId, workspaceId),
        eq(schema.labelTable.workspaceLabelId, labelId),
      ),
    );
  // One at a time, so a widely used label does not take the connection pool.
  for (const { projectId, taskId } of tasks)
    await enqueueLabelsChanged(projectId, taskId, actorId);
}

/** Reports every way a task's labels can change as `task.labels_changed`. */
export function subscribeAppWebhookLabelEvents(): void {
  for (const event of [
    "task.label_created",
    "task.label_assigned",
    "task.label_unassigned",
    "task.label_deleted",
    "task.labels_updated",
  ] as const) {
    subscribeToEvent(event, async ({ projectId, taskId, userId }) => {
      // A label change without a task has nothing to report.
      if (!taskId) return;
      await enqueueLabelsChanged(projectId, taskId, userId || null);
    });
  }

  // Synced and duplicated tasks start with their labels, without a label event.
  subscribeToEvent("task.created", async (event) => {
    if (await hasLabels(event.taskId))
      await enqueueLabelsChanged(
        event.projectId,
        event.taskId,
        event.currentUserId || null,
      );
  });

  subscribeToEvent("workspace.label_renamed", async (event) => {
    await enqueueForRenamedLabel(
      event.workspaceId,
      event.labelId,
      event.userId || null,
    );
  });
}
