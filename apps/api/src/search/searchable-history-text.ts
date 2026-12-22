import { type SQL, sql } from "drizzle-orm";
import type {
  TaskChangeEventData,
  TaskChangeType,
} from "../activity/task-change-activity";
import { activityTable } from "../database/schema";
import { projectAccessCondition } from "../project-access/project-access-condition";

type SearchableKeys<Type extends TaskChangeType> = {
  // Details the history shows for this kind of change.
  keys: ReadonlyArray<keyof TaskChangeEventData[Type]>;
  // Project ids the entry refers to; its details only match when the viewer
  // can see every one, as the history hides them otherwise.
  projectKeys?: ReadonlyArray<keyof TaskChangeEventData[Type]>;
  // Values are slugs like `in-progress`, which the history shows as
  // "In Progress".
  slugs?: boolean;
};

/**
 * The stored details search may match, per kind of task change. Only what
 * the history shows is listed, never ids. A new task change fails to compile
 * until it is listed here; other kinds of entries only match their content.
 */
const SEARCHABLE_HISTORY_KEYS = {
  title_changed: { keys: ["oldTitle", "newTitle"] },
  status_changed: { keys: ["oldStatus", "newStatus"], slugs: true },
  priority_changed: { keys: ["oldPriority", "newPriority"], slugs: true },
  due_date_changed: { keys: ["oldDueDate", "newDueDate"] },
  assignee_changed: { keys: ["newAssignee"] },
  unassigned: { keys: [] },
  moved: {
    keys: ["fromProjectName", "toProjectName"],
    projectKeys: ["fromProjectId", "toProjectId"],
  },
  custom_field_changed: {
    keys: ["fieldName", "oldValue", "newValue"],
    projectKeys: ["projectId"],
  },
} as const satisfies { [Type in TaskChangeType]: SearchableKeys<Type> };

// Matches how the history redacts these ids: an entry without one stays
// visible, and a deleted project counts as hidden.
function referencedProjectVisible(userId: string, projectId: SQL) {
  return sql`(
    ${projectId} IS NULL
    OR EXISTS (
      SELECT 1 FROM project AS history_project
      WHERE history_project.id = ${projectId}
        AND ${projectAccessCondition(userId, sql`history_project.id`)}
    )
  )`;
}

// Keys are the constants above, never user input.
function detail(key: PropertyKey) {
  return sql`(${activityTable.eventData}->>${sql.raw(`'${String(key)}'`)})`;
}

function searchableText(
  userId: string,
  entry: {
    keys: ReadonlyArray<PropertyKey>;
    projectKeys?: ReadonlyArray<PropertyKey>;
    slugs?: boolean;
  },
) {
  if (entry.keys.length === 0) return sql`NULL`;
  const text = sql`concat_ws(' ', ${sql.join(
    entry.keys.map((key) =>
      entry.slugs ? sql`translate(${detail(key)}, '-_', '  ')` : detail(key),
    ),
    sql`, `,
  )})`;
  const projectKeys = entry.projectKeys ?? [];
  if (projectKeys.length === 0) return text;
  const visible = sql.join(
    projectKeys.map((key) => referencedProjectVisible(userId, detail(key))),
    sql` AND `,
  );
  return sql`CASE WHEN ${visible} THEN ${text} END`;
}

/**
 * The text search matches a history entry against: its content, or else the
 * details the history shows for its kind. Details from projects the viewer
 * can't see stay out, so a match can't reveal those values existed.
 */
export function searchableHistoryText(userId: string) {
  const cases = Object.entries(SEARCHABLE_HISTORY_KEYS).map(
    ([type, entry]) =>
      sql`WHEN ${sql.raw(`'${type}'`)} THEN ${searchableText(userId, entry)}`,
  );
  return sql<string>`COALESCE(${activityTable.content}, CASE ${activityTable.type} ${sql.join(cases, sql` `)} END, '')`;
}
