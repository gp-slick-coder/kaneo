import { and, eq } from "drizzle-orm";
import db from "../../database";
import { oauthAppGrantTable } from "../schema";

/**
 * Ends a removed member's app connections in that workspace, with their
 * tokens and webhook subscriptions, so rejoining needs new consent.
 */
export async function revokeMemberAppGrants(
  workspaceId: string,
  userId: string,
): Promise<void> {
  await db
    .delete(oauthAppGrantTable)
    .where(
      and(
        eq(oauthAppGrantTable.workspaceId, workspaceId),
        eq(oauthAppGrantTable.userId, userId),
      ),
    );
}
