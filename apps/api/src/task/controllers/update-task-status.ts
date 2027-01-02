import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { withLockedTask } from "./with-locked-task";
import { taskTable } from "../../database/schema";
import { publishEvent } from "../../events";
import {
  publishTaskMutation,
  recordTaskMutation,
} from "./task-mutation-effects";
import { resolveTaskEditColumn } from "./resolve-task-edit-column";
import { touchWhenChanged } from "../touch-when-changed";
import { lockColumnTop } from "./lock-column-top";
import { publishRenumberedTasks } from "./publish-renumbered-tasks";
import { topPositionIfStatusChanges } from "./top-position-if-status-changes";

async function updateTaskStatus({
  id,
  status,
  currentUserId,
}: {
  id: string;
  status: string;
  currentUserId: string;
}) {
  let renumbered: Parameters<typeof publishRenumberedTasks>[2];
  const {
    before: existingTask,
    after: updatedTask,
    workspaceId,
  } = await withLockedTask(
    id,
    async (tx, existingTask) => {
      const columnId = await resolveTaskEditColumn(tx, existingTask, status);

      const top = await topPositionIfStatusChanges(
        tx,
        existingTask.projectId,
        existingTask.status,
        { status, columnId },
      );
      renumbered = top?.renumbered;

      const [updatedTask] = await tx
        .update(taskTable)
        .set(touchWhenChanged({ status, columnId, position: top?.position }))
        .where(eq(taskTable.id, id))
        .returning();

      if (!updatedTask) {
        throw new HTTPException(500, {
          message: "Failed to update task status",
        });
      }

      await recordTaskMutation(tx, existingTask, { status }, currentUserId);

      return updatedTask;
    },
    async (tx) => {
      const [task] = await tx
        .select({ projectId: taskTable.projectId })
        .from(taskTable)
        .where(eq(taskTable.id, id));
      if (task) await lockColumnTop(tx, [task.projectId], status, [id]);
    },
  );

  await publishRenumberedTasks(
    updatedTask.projectId,
    currentUserId,
    renumbered,
  );
  await publishTaskMutation(existingTask, updatedTask, currentUserId, {
    workspaceId,
    fields: ["status"],
  });

  if (
    existingTask.status === updatedTask.status &&
    existingTask.columnId !== updatedTask.columnId
  )
    await publishEvent("task.updated", {
      taskId: updatedTask.id,
      projectId: updatedTask.projectId,
      userId: currentUserId,
    });

  return updatedTask;
}

export default updateTaskStatus;
