import { asc, eq } from "drizzle-orm";
import db, { schema } from "../../database";
import type { AppScope } from "../oauth/scopes";
import { oauthAppClientTable, oauthAppGrantTable } from "../schema";

/** Every app connection in the workspace with the member it acts as. */
export async function listWorkspaceAppConnections(workspaceId: string) {
  const rows = await db
    .select({
      id: oauthAppGrantTable.id,
      clientId: oauthAppClientTable.id,
      clientName: oauthAppClientTable.name,
      scopes: oauthAppGrantTable.scopes,
      createdAt: oauthAppGrantTable.createdAt,
      userId: schema.userTable.id,
      userName: schema.userTable.name,
      userEmail: schema.userTable.email,
    })
    .from(oauthAppGrantTable)
    .innerJoin(
      oauthAppClientTable,
      eq(oauthAppClientTable.id, oauthAppGrantTable.clientId),
    )
    .innerJoin(
      schema.userTable,
      eq(schema.userTable.id, oauthAppGrantTable.userId),
    )
    .where(eq(oauthAppGrantTable.workspaceId, workspaceId))
    .orderBy(asc(oauthAppGrantTable.createdAt), asc(oauthAppGrantTable.id));

  return rows.map((row) => ({
    id: row.id,
    client: { id: row.clientId, name: row.clientName },
    scopes: row.scopes as AppScope[],
    createdAt: row.createdAt,
    user: { id: row.userId, name: row.userName, email: row.userEmail },
  }));
}
