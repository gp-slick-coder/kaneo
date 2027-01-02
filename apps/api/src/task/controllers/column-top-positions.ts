import { and, asc, eq, ne, sql } from "drizzle-orm";
import type db from "../../database";
import { columnTable, taskTable } from "../../database/schema";
import { firstTaskPosition } from "./first-task-position";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// For a status change of several tasks: a `position` to set along with it that
// puts those whose status really changes at the top of the column, in the order
// the board showed them. Call with the project and task locks held.
export async function columnTopPositions(
  tx: Transaction,
  projectId: string,
  status: string,
  columnId: string | null,
  taskIds: string[],
) {
  const moving = await tx
    .select({ id: taskTable.id })
    .from(taskTable)
    .leftJoin(columnTable, eq(columnTable.id, taskTable.columnId))
    .where(
      and(
        sql`${taskTable.id} = ANY(${sql.param(taskIds)}::text[])`,
        eq(taskTable.projectId, projectId),
        ne(taskTable.status, status),
      ),
    )
    .orderBy(
      asc(columnTable.position),
      asc(taskTable.position),
      asc(taskTable.createdAt),
      asc(taskTable.id),
    );
  if (moving.length === 0) return { position: undefined, renumbered: [] };
  const first = await firstTaskPosition(
    tx,
    projectId,
    status,
    columnId,
    undefined,
    moving.length,
  );
  const positions = new Map(
    moving.map(({ id }, index) => [id, first.position + index]),
  );
  return {
    position: sql<number>`coalesce((${JSON.stringify(Object.fromEntries(positions))}::jsonb ->> ${taskTable.id})::integer, ${taskTable.position})`,
    renumbered: first.renumbered.filter(({ id }) => !positions.has(id)),
  };
}
