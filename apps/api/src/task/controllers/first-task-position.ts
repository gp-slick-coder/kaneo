import { and, asc, eq, isNull, min, or, sql } from "drizzle-orm";
import type db from "../../database";
import { taskTable } from "../../database/schema";
import { MAX_TASK_POSITION } from "./next-task-position";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const SPACING = 1024;

// Call with the project locked in this same transaction (claimTaskNumber or
// lockProjectPositions), like nextTaskPosition. Returns the first of `count`
// free places at the top. `renumbered` holds the existing tasks whose position
// had to change; callers must announce them once the transaction commits.
export async function firstTaskPosition(
  tx: Transaction,
  projectId: string,
  status: string,
  columnId: string | null,
  parentTaskId?: string,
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
  if (minimum === null) return { position: SPACING, renumbered: [] };
  if (minimum >= count) return { position: minimum - count, renumbered: [] };

  // Same lock order as reorder and bulk updates; the latter do not always hold
  // the project lock. The caller locks the parent next, so it joins in here.
  await tx
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(
      parentTaskId
        ? or(
            scope,
            and(
              eq(taskTable.projectId, projectId),
              eq(taskTable.id, parentTaskId),
            ),
          )
        : scope,
    )
    .orderBy(asc(taskTable.id))
    .for("update");

  // Positions cannot go below 0, so make room at the top. The gaps keep this
  // rare. Same order as the board; not an edit, so updatedAt stays as it is.
  const ranked = tx.$with("ranked").as(
    tx
      .select({
        id: taskTable.id,
        rank: sql<number>`row_number() over (order by ${taskTable.position}, ${taskTable.id})`.as(
          "rank",
        ),
        gap: sql<number>`least(${SPACING}::bigint, (${MAX_TASK_POSITION}::bigint - ${count}) / count(*) over ())`.as(
          "gap",
        ),
      })
      .from(taskTable)
      .where(scope),
  );
  const renumbered = await tx
    .with(ranked)
    .update(taskTable)
    .set({
      position: sql`(${ranked.rank} * ${ranked.gap} + ${count} - 1)::integer`,
    })
    .from(ranked)
    .where(eq(taskTable.id, ranked.id))
    .returning({
      id: taskTable.id,
      position: taskTable.position,
      status: taskTable.status,
      updatedAt: taskTable.updatedAt,
    });
  const first = renumbered.reduce(
    (lowest, task) => Math.min(lowest, task.position ?? lowest),
    MAX_TASK_POSITION,
  );
  return { position: first - count, renumbered };
}
