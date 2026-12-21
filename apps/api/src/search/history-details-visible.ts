import { type SQL, sql } from "drizzle-orm";
import { activityTable } from "../database/schema";
import { projectAccessCondition } from "../project-access/project-access-condition";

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

/**
 * Whether search may match a history entry's stored details. Custom field
 * changes and moves keep names and values from the project they happened in,
 * which the history hides from viewers who can't see that project, so a
 * match on them would reveal those values existed.
 */
export function historyDetailsVisible(userId: string) {
  const data = activityTable.eventData;
  return sql<boolean>`(
    CASE ${activityTable.type}
      WHEN 'custom_field_changed' THEN ${referencedProjectVisible(userId, sql`${data}->>'projectId'`)}
      WHEN 'moved' THEN ${referencedProjectVisible(userId, sql`${data}->>'fromProjectId'`)}
        AND ${referencedProjectVisible(userId, sql`${data}->>'toProjectId'`)}
      ELSE TRUE
    END
  )`;
}
