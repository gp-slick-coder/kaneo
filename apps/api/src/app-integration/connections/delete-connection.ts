import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { oauthAppGrantTable } from "../schema";

/**
 * Disconnects an app: deleting the grant cascades to its tokens and webhook
 * subscriptions, so the app needs new consent to come back. The owner
 * condition keeps callers to connections they may manage.
 */
export async function deleteAppConnection(
  connectionId: string,
  owner: { userId: string } | { workspaceId: string },
): Promise<void> {
  const deleted = await db
    .delete(oauthAppGrantTable)
    .where(
      and(
        eq(oauthAppGrantTable.id, connectionId),
        "userId" in owner
          ? eq(oauthAppGrantTable.userId, owner.userId)
          : eq(oauthAppGrantTable.workspaceId, owner.workspaceId),
      ),
    )
    .returning({ id: oauthAppGrantTable.id });
  if (deleted.length === 0)
    throw new HTTPException(404, { message: "Connection not found" });
}
