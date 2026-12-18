import { desc, eq, inArray, sql } from "drizzle-orm";
import type db from "../database";
import { activityTable } from "../database/schema";
import createActivities from "./controllers/create-activities";
import { activityKind, canMerge, mergeActivity } from "./merge-activity";

type NewActivity = typeof activityTable.$inferInsert;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const ACTIVITY_MERGE_WINDOW_MINUTES = 5;

const utcClockNow = sql`(clock_timestamp() AT TIME ZONE 'utc')`;
const mergeWindow = sql.raw(
  `interval '${ACTIVITY_MERGE_WINDOW_MINUTES} minutes'`,
);

const isOwnChange = (activity: {
  userId?: string | null;
  externalSource?: string | null;
}) => Boolean(activity.userId) && !activity.externalSource;

/**
 * Records task history, folding a person's repeated change of the same kind
 * into their previous entry while it is still the task's newest one and at
 * most a few minutes old. Saving a title three times in a row then reads as
 * one change instead of three.
 *
 * Callers hold the task row lock, which serialises field edits. Comments and
 * system-written entries do not take it, so one committing while a merge runs
 * can sit right after an entry that was merged rather than a new one.
 */
export async function recordTaskActivities(
  tx: Transaction,
  activities: NewActivity[],
) {
  const candidates = activities.filter(
    (activity) => activityKind(activity.type) && isOwnChange(activity),
  );
  const taskIds = [...new Set(candidates.map((activity) => activity.taskId))];
  const latest = new Map(
    taskIds.length === 0
      ? []
      : (
          await tx
            .selectDistinctOn([activityTable.taskId], {
              id: activityTable.id,
              taskId: activityTable.taskId,
              type: activityTable.type,
              userId: activityTable.userId,
              externalSource: activityTable.externalSource,
              eventData: activityTable.eventData,
              recent: sql<boolean>`${activityTable.updatedAt} >= ${utcClockNow} - ${mergeWindow}`,
            })
            .from(activityTable)
            .where(inArray(activityTable.taskId, taskIds))
            .orderBy(
              activityTable.taskId,
              desc(activityTable.createdAt),
              desc(activityTable.id),
            )
        ).map((row) => [row.taskId, row]),
  );

  const inserts: NewActivity[] = [];
  for (const activity of activities) {
    const previous = latest.get(activity.taskId);
    if (
      !previous?.recent ||
      !candidates.includes(activity) ||
      !isOwnChange(previous) ||
      previous.userId !== activity.userId ||
      !canMerge(previous, activity)
    ) {
      inserts.push(activity);
      continue;
    }
    // One mutation can merge into the previous entry at most once.
    latest.delete(activity.taskId);
    const merged = mergeActivity(previous, activity);
    if (merged) {
      await tx
        .update(activityTable)
        // createdAt stays when the change began; updatedAt keeps the window
        // sliding while the person keeps editing.
        .set({ ...merged, updatedAt: utcClockNow })
        .where(eq(activityTable.id, previous.id));
    } else {
      await tx.delete(activityTable).where(eq(activityTable.id, previous.id));
    }
  }

  if (inserts.length > 0) await createActivities(inserts, tx);
}
