import { and, asc, eq, exists, notExists, notInArray, sql } from "drizzle-orm";
import db from "../database";
import { columnTable, dataMigrationTable, taskTable } from "../database/schema";

const COMPLETION_ID = "task-column-links-v1";

// Older imports left tasks without a column link or with one that no longer
// matches their status. The board falls back to the status, but readers that
// only follow the link (reminders, for example) get those tasks wrong.
export async function repairTaskColumnLinks() {
  await db.transaction(async (tx) => {
    // Instances that start together wait here, then see the marker.
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('task-column-links-v1'))`,
    );
    const [completed] = await tx
      .select({ id: dataMigrationTable.id })
      .from(dataMigrationTable)
      .where(eq(dataMigrationTable.id, COMPLETION_ID));
    if (completed) return;

    const validLink = tx
      .select({ id: columnTable.id })
      .from(columnTable)
      .where(
        and(
          eq(columnTable.id, taskTable.columnId),
          eq(columnTable.projectId, taskTable.projectId),
          eq(columnTable.slug, taskTable.status),
        ),
      );
    // Same choice as the fallback column in get-tasks.ts, so no task moves on
    // the board.
    const boardColumn = tx
      .select({ id: columnTable.id })
      .from(columnTable)
      .where(
        and(
          eq(columnTable.projectId, taskTable.projectId),
          eq(columnTable.slug, taskTable.status),
        ),
      )
      .orderBy(
        asc(columnTable.isFinal),
        asc(columnTable.position),
        asc(columnTable.id),
      )
      .limit(1);
    // Not an edit, so updatedAt stays as it is.
    await tx
      .update(taskTable)
      .set({ columnId: sql`(${boardColumn})` })
      .where(
        and(
          notInArray(taskTable.status, ["planned", "archived"]),
          notExists(validLink),
          exists(boardColumn),
        ),
      );

    await tx.insert(dataMigrationTable).values({ id: COMPLETION_ID });
  });
}
