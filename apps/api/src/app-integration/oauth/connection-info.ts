import { eq } from "drizzle-orm";
import db, { schema } from "../../database";
import type { DbOrTx } from "../../project-access/db-or-tx";
import type { AppScope } from "./scopes";

/** Who and where an app acts: returned with tokens and by GET /oauth/connection. */
export async function getConnectionInfo(
  grant: { userId: string; workspaceId: string; scopes: AppScope[] },
  database: DbOrTx = db,
) {
  const [user] = await database
    .select({
      id: schema.userTable.id,
      name: schema.userTable.name,
      email: schema.userTable.email,
    })
    .from(schema.userTable)
    .where(eq(schema.userTable.id, grant.userId))
    .limit(1);
  const [workspace] = await database
    .select({
      id: schema.workspaceTable.id,
      name: schema.workspaceTable.name,
      slug: schema.workspaceTable.slug,
    })
    .from(schema.workspaceTable)
    .where(eq(schema.workspaceTable.id, grant.workspaceId))
    .limit(1);
  if (!user || !workspace) return null;
  return { user, workspace, scopes: grant.scopes };
}
