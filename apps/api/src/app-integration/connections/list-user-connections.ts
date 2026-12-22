import { asc, eq } from "drizzle-orm";
import db, { schema } from "../../database";
import type { AppScope } from "../oauth/scopes";
import { oauthAppClientTable, oauthAppGrantTable } from "../schema";

/** The apps the user approved, in every workspace, oldest first. */
export async function listUserAppConnections(userId: string) {
  const rows = await db
    .select({
      id: oauthAppGrantTable.id,
      clientId: oauthAppClientTable.id,
      clientName: oauthAppClientTable.name,
      scopes: oauthAppGrantTable.scopes,
      createdAt: oauthAppGrantTable.createdAt,
      workspaceId: schema.workspaceTable.id,
      workspaceName: schema.workspaceTable.name,
      workspaceSlug: schema.workspaceTable.slug,
    })
    .from(oauthAppGrantTable)
    .innerJoin(
      oauthAppClientTable,
      eq(oauthAppClientTable.id, oauthAppGrantTable.clientId),
    )
    .innerJoin(
      schema.workspaceTable,
      eq(schema.workspaceTable.id, oauthAppGrantTable.workspaceId),
    )
    .where(eq(oauthAppGrantTable.userId, userId))
    .orderBy(asc(oauthAppGrantTable.createdAt), asc(oauthAppGrantTable.id));

  return rows.map((row) => ({
    id: row.id,
    client: { id: row.clientId, name: row.clientName },
    scopes: row.scopes as AppScope[],
    createdAt: row.createdAt,
    workspace: {
      id: row.workspaceId,
      name: row.workspaceName,
      slug: row.workspaceSlug,
    },
  }));
}
