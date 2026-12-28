import { Column, is, SQL, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { taskTable, utcNow } from "../database/schema";

type TaskSet = PgUpdateSetSource<typeof taskTable>;
type Touched<T> = T & { updatedAt?: SQL };

// The fields people see on a task. Position, column and integration
// bookkeeping never move a task up in "Last updated".
const trackedFields = [
  "title",
  "description",
  "status",
  "priority",
  "userId",
  "startDate",
  "dueDate",
  "dueDateTimeZone",
  "recurrence",
  "projectId",
] as const;

/**
 * Adds an `updatedAt` that moves to the database clock only for rows where a
 * tracked field really changes. SET expressions see the old row, so this also
 * works for multi-row updates and SQL values.
 */
export function touchWhenChanged<T extends Omit<TaskSet, "updatedAt">>(
  values: T,
): Touched<T> {
  const checks = trackedFields.flatMap((field) => {
    const value = values[field];
    if (value === undefined) return [];
    const column = taskTable[field];
    const next =
      is(value, SQL) || is(value, Column) ? value : sql.param(value, column);
    return [sql`${column} is distinct from ${next}`];
  });
  if (checks.length === 0) return values as Touched<T>;
  return {
    ...values,
    updatedAt: sql`case when ${sql.join(checks, sql` or `)} then ${utcNow} else ${taskTable.updatedAt} end`,
  };
}

/** Moves a task up after a change stored outside the task row. */
export const touchedNow = { updatedAt: utcNow } satisfies TaskSet;
