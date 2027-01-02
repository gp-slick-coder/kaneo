import { and, eq, isNull, min, or } from "drizzle-orm";
import type db from "../../database";
import { taskTable } from "../../database/schema";
import { MIN_TASK_POSITION } from "./next-task-position";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const EMPTY_COLUMN_POSITION = 1024;

// Call with the project locked in this same transaction (claimTaskNumber or
// lockProjectPositions), like nextTaskPosition. Returns the first of `count`
// free places at the top, which can be below zero.
export async function firstTaskPosition(
  tx: Transaction,
  projectId: string,
  status: string,
  columnId: string | null,
  count = 1,
) {
  const scope = and(
    eq(taskTable.projectId, projectId),
    columnId
      ? or(
          eq(taskTable.columnId, columnId),
          // The board also shows unlinked legacy tasks in this column.
          and(isNull(taskTable.columnId), eq(taskTable.status, status)),
        )
      : eq(taskTable.status, status),
  );
  const [range] = await tx
    .select({ minimum: min(taskTable.position) })
    .from(taskTable)
    .where(scope);
  const minimum = range?.minimum ?? null;
  if (minimum === null) return EMPTY_COLUMN_POSITION;
  // A client can save the lowest position there is; tie there rather than fail.
  return Math.max(minimum - count, MIN_TASK_POSITION);
}
