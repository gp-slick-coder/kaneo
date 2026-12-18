import { and, eq, inArray, not } from "drizzle-orm";
import createActivities from "../activity/controllers/create-activities";
import { taskChangeActivity } from "../activity/task-change-activity";
import { schema } from "../database";
import type { DbOrTx } from "./db-or-tx";
import { projectAccessCondition } from "./project-access-condition";

export async function unassignInaccessibleTasks(
  database: DbOrTx,
  change: { workspaceId: string; userId: string; actorId: string },
): Promise<{ id: string; projectId: string }[]> {
  // Automatic cleanup after an access change, not an edit: deliberately
  // keeps "Last updated".
  const unassigned = await database
    .update(schema.taskTable)
    .set({ userId: null })
    .where(
      and(
        eq(schema.taskTable.userId, change.userId),
        inArray(
          schema.taskTable.projectId,
          database
            .select({ id: schema.projectTable.id })
            .from(schema.projectTable)
            .where(
              and(
                eq(schema.projectTable.workspaceId, change.workspaceId),
                not(
                  projectAccessCondition(change.userId, schema.projectTable.id),
                ),
              ),
            ),
        ),
      ),
    )
    .returning({
      id: schema.taskTable.id,
      projectId: schema.taskTable.projectId,
    });

  await createActivities(
    unassigned.map((task) =>
      taskChangeActivity(
        { taskId: task.id, userId: change.actorId },
        "unassigned",
        {},
      ),
    ),
    database,
  );

  return unassigned;
}
