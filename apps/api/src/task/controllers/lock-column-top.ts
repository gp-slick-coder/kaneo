import { and, asc, eq, inArray, lt, or } from "drizzle-orm";
import type db from "../../database";
import { projectTable, taskTable } from "../../database/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The lock claimTaskNumber takes, without claiming a number, so positions are
// allocated one at a time. Take it before locking any task of the project:
// creates and reorders lock the project first.
export async function lockProjectPositions(
  tx: Pick<Transaction, "select">,
  projectIds: string[],
) {
  await tx
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(inArray(projectTable.id, projectIds))
    .orderBy(asc(projectTable.id))
    .for("no key update");
}

// Call before locking the tasks that are about to get `status`. A column
// without room on top gets renumbered, which locks all its tasks; taking them
// together with the moving ones keeps the ID order of reorder and bulk updates.
export async function lockColumnTop(
  tx: Transaction,
  projectIds: string[],
  status: string,
  taskIds: string[],
) {
  await lockProjectPositions(tx, projectIds);
  const column = and(
    inArray(taskTable.projectId, projectIds),
    eq(taskTable.status, status),
  );
  const [full] = await tx
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(and(column, lt(taskTable.position, taskIds.length)))
    .limit(1);
  if (!full) return;
  await tx
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(or(column, inArray(taskTable.id, taskIds)))
    .orderBy(asc(taskTable.id))
    .for("update");
}
