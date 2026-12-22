import { and, eq, gt, isNull } from "drizzle-orm";
import db, { schema } from "../../database";
import { notBannedCondition } from "../../utils/user-ban";
import {
  oauthAppClientTable,
  oauthAppGrantTable,
  oauthAppTokenTable,
} from "../schema";
import type { AppGrant } from "./app-grant";
import type { AppScope } from "./scopes";
import { hashToken } from "./tokens";

/**
 * Resolves an access token to its grant. The user must still be an active
 * member of the granted workspace, so removing the member or archiving the
 * workspace stops the app without touching its tokens.
 */
export async function verifyAppAccessToken(
  token: string,
): Promise<AppGrant | null> {
  const [row] = await db
    .select({
      grantId: oauthAppGrantTable.id,
      clientId: oauthAppGrantTable.clientId,
      clientName: oauthAppClientTable.name,
      userId: oauthAppGrantTable.userId,
      workspaceId: oauthAppGrantTable.workspaceId,
      scopes: oauthAppGrantTable.scopes,
    })
    .from(oauthAppTokenTable)
    .innerJoin(
      oauthAppGrantTable,
      eq(oauthAppTokenTable.grantId, oauthAppGrantTable.id),
    )
    .innerJoin(
      oauthAppClientTable,
      eq(oauthAppGrantTable.clientId, oauthAppClientTable.id),
    )
    .innerJoin(
      schema.userTable,
      eq(oauthAppGrantTable.userId, schema.userTable.id),
    )
    .innerJoin(
      schema.workspaceUserTable,
      and(
        eq(schema.workspaceUserTable.userId, oauthAppGrantTable.userId),
        eq(
          schema.workspaceUserTable.workspaceId,
          oauthAppGrantTable.workspaceId,
        ),
      ),
    )
    .innerJoin(
      schema.workspaceTable,
      eq(schema.workspaceTable.id, oauthAppGrantTable.workspaceId),
    )
    .where(
      and(
        eq(oauthAppTokenTable.tokenHash, hashToken(token)),
        eq(oauthAppTokenTable.kind, "access"),
        gt(oauthAppTokenTable.expiresAt, new Date()),
        isNull(schema.workspaceTable.archivedAt),
        notBannedCondition(),
      ),
    )
    .limit(1);
  if (!row) return null;
  return { ...row, scopes: row.scopes as AppScope[] };
}
