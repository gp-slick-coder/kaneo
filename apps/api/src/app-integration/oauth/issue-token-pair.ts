import type { DbOrTx } from "../../project-access/db-or-tx";
import { oauthAppTokenTable } from "../schema";
import {
  ACCESS_TOKEN_PREFIX,
  ACCESS_TOKEN_TTL_SECONDS,
  hashToken,
  newSecretToken,
  REFRESH_TOKEN_PREFIX,
  REFRESH_TOKEN_TTL_MS,
} from "./tokens";

export async function issueTokenPair(
  database: DbOrTx,
  grantId: string,
  parentId: string | null,
) {
  const accessToken = newSecretToken(ACCESS_TOKEN_PREFIX);
  const refreshToken = newSecretToken(REFRESH_TOKEN_PREFIX);
  const now = Date.now();
  await database.insert(oauthAppTokenTable).values([
    {
      grantId,
      kind: "access",
      tokenHash: hashToken(accessToken),
      parentId,
      expiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000),
    },
    {
      grantId,
      kind: "refresh",
      tokenHash: hashToken(refreshToken),
      parentId,
      expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
    },
  ]);
  return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
}
