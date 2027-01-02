import { and, eq } from "drizzle-orm";
import db from "../database";
import { integrationTable, projectTable } from "../database/schema";
import { activeIntegrationCondition } from "../plugins/active-integration-condition";
import {
  type GitHubConfig,
  hasVerifiedGitHubBinding,
} from "../plugins/github/config";
import { projectAccessCondition } from "../project-access/project-access-condition";

function parseConfig(value: string): GitHubConfig | null {
  try {
    const config = JSON.parse(value) as GitHubConfig;
    return hasVerifiedGitHubBinding(config) &&
      typeof config.repositoryOwner === "string" &&
      typeof config.repositoryName === "string"
      ? config
      : null;
  } catch {
    return null;
  }
}

/** Verified GitHub connections of the projects this user can access. */
export async function findPreviewIntegrations(
  workspaceId: string,
  userId: string,
) {
  const rows = await db
    .select({ config: integrationTable.config })
    .from(integrationTable)
    .innerJoin(projectTable, eq(integrationTable.projectId, projectTable.id))
    .where(
      and(
        eq(projectTable.workspaceId, workspaceId),
        eq(integrationTable.type, "github"),
        activeIntegrationCondition(),
        projectAccessCondition(userId, projectTable.id),
      ),
    );

  return rows.flatMap((row) => parseConfig(row.config) ?? []);
}
