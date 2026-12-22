import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectTable } from "../../database/schema";
import {
  findProjectKeyConflict,
  isSameProjectKey,
  projectKeyTakenMessage,
} from "../project-key";

// Every field is optional. An omitted key keeps the stored value, so one
// change does not overwrite a concurrent edit of another field, and clients
// that predate a switch cannot reset it.
export type ProjectFields = {
  name?: string;
  icon?: string;
  slug?: string;
  description?: string;
  isPublic?: boolean;
};

export type ProjectSettingsPatch = {
  includeSubtasks?: boolean;
  timeTrackingEnabled?: boolean;
};

function definedValues<T extends object>(values: T) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

async function updateProject(
  id: string,
  workspaceId: string,
  canShare: boolean,
  // Partial for PATCH: omitted fields keep their stored value.
  fields: Partial<ProjectFields>,
  settings: ProjectSettingsPatch = {},
) {
  const { slug, isPublic } = fields;

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(1524, hashtext(${workspaceId}))`,
    );

    const [existingProject] = await tx
      .select()
      .from(projectTable)
      .where(
        and(eq(projectTable.id, id), eq(projectTable.workspaceId, workspaceId)),
      )
      .for("update");

    if (!existingProject) {
      throw new HTTPException(404, {
        message:
          "Project doesn't exist or doesn't belong to the specified workspace",
      });
    }

    if (
      isPublic !== undefined &&
      isPublic !== existingProject.isPublic &&
      !canShare
    ) {
      throw new HTTPException(403, {
        message:
          "Changing project visibility requires the project:share permission",
      });
    }

    if (slug !== undefined && !isSameProjectKey(slug, existingProject.slug)) {
      const keyConflict = await findProjectKeyConflict(tx, workspaceId, slug, {
        excludeProjectId: id,
      });
      if (keyConflict) {
        throw new HTTPException(409, {
          message: projectKeyTakenMessage(slug, keyConflict.name),
        });
      }
    }

    const changes = { ...definedValues(fields), ...definedValues(settings) };
    if (Object.keys(changes).length === 0) return existingProject;

    const [updatedProject] = await tx
      .update(projectTable)
      .set(changes)
      .where(eq(projectTable.id, id))
      .returning();

    return updatedProject;
  });
}

export default updateProject;
