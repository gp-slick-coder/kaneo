import { and, count, eq, isNull, max, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type db from "../../database";
import { taskTable } from "../../database/schema";

// Negative, so a task can go on top without moving the others.
export const MIN_TASK_POSITION = -2_147_483_648;
export const MAX_TASK_POSITION = 2_147_483_646;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function assertTaskPosition(position: number) {
  if (
    !Number.isInteger(position) ||
    position < MIN_TASK_POSITION ||
    position > MAX_TASK_POSITION
  ) {
    throw new HTTPException(400, {
      message: `Position must be an integer between ${MIN_TASK_POSITION} and ${MAX_TASK_POSITION}`,
    });
  }
}

// Call after claimTaskNumber has locked the destination project in this same
// transaction, so concurrent creates/moves cannot allocate the same position.
export async function nextTaskPosition(
  tx: Transaction,
  projectId: string,
  status: string,
  columnId: string | null,
) {
  const scope = and(
    eq(taskTable.projectId, projectId),
    columnId
      ? or(
          eq(taskTable.columnId, columnId),
          // The board also shows unlinked tasks in this column.
          and(isNull(taskTable.columnId), eq(taskTable.status, status)),
        )
      : eq(taskTable.status, status),
  );
  const [range] = await tx
    .select({ maximum: max(taskTable.position), total: count() })
    .from(taskTable)
    .where(scope);
  const maximum = Math.max(0, range?.maximum ?? 0);
  if (maximum < MAX_TASK_POSITION) return maximum + 1;

  // Repair legacy poisoned positions in SQL, preserving relative order. Merely
  // rejecting future bad values would leave existing projects unable to append.
  const total = range?.total ?? 0;
  if (total >= MAX_TASK_POSITION) {
    throw new HTTPException(409, {
      message: "Task column has reached its capacity",
    });
  }
  await tx.execute(sql`
    WITH ranked AS (
      SELECT ${taskTable.id} AS id,
        row_number() OVER (ORDER BY ${taskTable.position}, ${taskTable.createdAt}, ${taskTable.id}) AS position
      FROM ${taskTable}
      WHERE ${scope}
    )
    UPDATE ${taskTable} SET position = ranked.position::integer
    FROM ranked WHERE ${taskTable.id} = ranked.id
  `);
  return total + 1;
}
