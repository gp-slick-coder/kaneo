import { createHash } from "node:crypto";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import db, { schema } from "../../database";
import { notBannedCondition } from "../../utils/user-ban";
import { oauthAppGrantTable, oauthAppTokenTable } from "../schema";
import type { AppClient } from "./clients";
import { consumeAuthorizationCode } from "./authorization";
import { getConnectionInfo } from "./connection-info";
import { issueTokenPair } from "./issue-token-pair";
import type { AppScope } from "./scopes";
import { hashToken, REFRESH_RETRY_GRACE_MS } from "./tokens";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Used refresh tokens are kept this long so a stolen, already-rotated token
// is recognised and revokes the connection instead of failing silently.
const USED_REFRESH_TOKEN_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function verifyPkce(codeVerifier: string, codeChallenge: string) {
  return (
    createHash("sha256").update(codeVerifier).digest("base64url") ===
    codeChallenge
  );
}

async function isActiveMember(
  tx: Transaction,
  userId: string,
  workspaceId: string,
) {
  const [member] = await tx
    .select({ id: schema.workspaceUserTable.id })
    .from(schema.workspaceUserTable)
    .innerJoin(
      schema.userTable,
      eq(schema.userTable.id, schema.workspaceUserTable.userId),
    )
    .innerJoin(
      schema.workspaceTable,
      eq(schema.workspaceTable.id, schema.workspaceUserTable.workspaceId),
    )
    .where(
      and(
        eq(schema.workspaceUserTable.userId, userId),
        eq(schema.workspaceUserTable.workspaceId, workspaceId),
        isNull(schema.workspaceTable.archivedAt),
        notBannedCondition(),
      ),
    )
    .limit(1);
  return Boolean(member);
}

async function tokenResponse(
  tx: Transaction,
  grant: { userId: string; workspaceId: string; scopes: string[] },
  tokens: Awaited<ReturnType<typeof issueTokenPair>>,
) {
  const scopes = grant.scopes as AppScope[];
  const connection = await getConnectionInfo({ ...grant, scopes }, tx);
  return {
    access_token: tokens.accessToken,
    token_type: "Bearer",
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: scopes.join(" "),
    user: connection?.user,
    workspace: connection?.workspace,
  };
}

export async function exchangeAuthorizationCode(
  client: AppClient,
  params: { code: string; redirectUri: string; codeVerifier: string },
) {
  const stored = await consumeAuthorizationCode(params.code);
  if (
    !stored ||
    stored.clientId !== client.id ||
    stored.redirectUri !== params.redirectUri ||
    !verifyPkce(params.codeVerifier, stored.codeChallenge)
  )
    return null;

  return db.transaction(async (tx) => {
    if (!(await isActiveMember(tx, stored.userId, stored.workspaceId)))
      return null;
    const [grant] = await tx
      .insert(oauthAppGrantTable)
      .values({
        clientId: client.id,
        userId: stored.userId,
        workspaceId: stored.workspaceId,
        scopes: stored.scopes,
      })
      .returning();
    if (!grant) return null;
    const tokens = await issueTokenPair(tx, grant.id, null);
    return tokenResponse(tx, grant, tokens);
  });
}

export async function refreshAppTokens(
  client: AppClient,
  refreshToken: string,
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ token: oauthAppTokenTable, grant: oauthAppGrantTable })
      .from(oauthAppTokenTable)
      .innerJoin(
        oauthAppGrantTable,
        eq(oauthAppTokenTable.grantId, oauthAppGrantTable.id),
      )
      .where(
        and(
          eq(oauthAppTokenTable.tokenHash, hashToken(refreshToken)),
          eq(oauthAppTokenTable.kind, "refresh"),
        ),
      )
      .limit(1)
      .for("update", { of: oauthAppTokenTable });
    if (!row || row.grant.clientId !== client.id) return null;
    const { token, grant } = row;
    const now = new Date();
    if (token.expiresAt <= now) return null;

    if (token.usedAt) {
      if (now.getTime() - token.usedAt.getTime() > REFRESH_RETRY_GRACE_MS) {
        // A rotated token came back: assume it leaked and end the connection.
        await tx
          .delete(oauthAppGrantTable)
          .where(eq(oauthAppGrantTable.id, grant.id));
        return null;
      }
      // A retry after a lost response: replace what the first use issued.
      await tx
        .delete(oauthAppTokenTable)
        .where(eq(oauthAppTokenTable.parentId, token.id));
    } else {
      await tx
        .update(oauthAppTokenTable)
        .set({ usedAt: now })
        .where(eq(oauthAppTokenTable.id, token.id));
    }

    if (!(await isActiveMember(tx, grant.userId, grant.workspaceId)))
      return null;

    await tx
      .delete(oauthAppTokenTable)
      .where(
        and(
          eq(oauthAppTokenTable.grantId, grant.id),
          or(
            lt(oauthAppTokenTable.expiresAt, now),
            lt(
              oauthAppTokenTable.usedAt,
              new Date(now.getTime() - USED_REFRESH_TOKEN_RETENTION_MS),
            ),
          ),
        ),
      );
    const tokens = await issueTokenPair(tx, grant.id, token.id);
    return tokenResponse(tx, grant, tokens);
  });
}

/**
 * RFC 7009. Revoking either token ends the whole connection: every token of
 * the grant and every webhook subscription the app created with it.
 */
export async function revokeAppToken(client: AppClient, token: string) {
  const [row] = await db
    .select({ grantId: oauthAppTokenTable.grantId })
    .from(oauthAppTokenTable)
    .innerJoin(
      oauthAppGrantTable,
      eq(oauthAppTokenTable.grantId, oauthAppGrantTable.id),
    )
    .where(
      and(
        eq(oauthAppTokenTable.tokenHash, hashToken(token)),
        eq(oauthAppGrantTable.clientId, client.id),
      ),
    )
    .limit(1);
  if (!row) return;
  await db
    .delete(oauthAppGrantTable)
    .where(eq(oauthAppGrantTable.id, row.grantId));
}
