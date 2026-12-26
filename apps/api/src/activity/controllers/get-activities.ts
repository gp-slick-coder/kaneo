import { and, desc, eq, getTableColumns } from "drizzle-orm";
import db from "../../database";
import { activityTable, projectTable, taskTable } from "../../database/schema";
import { projectAccessCondition } from "../../project-access/project-access-condition";
import { externalActivityName } from "../external-actor";
import { redactInaccessibleCustomFields } from "../redact-inaccessible-custom-fields";
import { redactInaccessibleMoves } from "../redact-inaccessible-moves";

async function getActivitiesFromTaskId(
  taskId: string,
  viewerId: string,
  limit?: number,
  workspaceId?: string,
) {
  const query = db
    .select(getTableColumns(activityTable))
    .from(activityTable)
    .innerJoin(taskTable, eq(taskTable.id, activityTable.taskId))
    .innerJoin(projectTable, eq(projectTable.id, taskTable.projectId))
    .where(
      and(
        eq(activityTable.taskId, taskId),
        workspaceId ? eq(projectTable.workspaceId, workspaceId) : undefined,
        projectAccessCondition(viewerId, projectTable.id),
      ),
    )
    .orderBy(desc(activityTable.createdAt), desc(activityTable.id));
  const activities = await (limit === undefined ? query : query.limit(limit));

  activities.forEach((x) => {
    x.externalUserName = externalActivityName(x);
    if (x.content && x.type !== "comment") {
      x.content = x.content.replace(/\n+/g, "\n");
    }
  });

  return redactInaccessibleCustomFields(
    viewerId,
    await redactInaccessibleMoves(viewerId, activities),
  );
}

export default getActivitiesFromTaskId;
