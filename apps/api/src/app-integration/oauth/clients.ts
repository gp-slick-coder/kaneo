import { randomUUID } from "node:crypto";
import { and, count, eq, gt, lt, notExists, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { oauthAppClientTable, oauthAppGrantTable } from "../schema";
import {
  CLIENT_SECRET_PREFIX,
  hashToken,
  matchesHash,
  newSecretToken,
} from "./tokens";

export type AppClient = typeof oauthAppClientTable.$inferSelect;

// Registration is open, like for MCP clients. Clients that never complete a
// connection are dropped after a while; connected ones are kept for good so
// a hosted app can register once and reuse its credentials.
const UNUSED_CLIENT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REGISTRATIONS_PER_MINUTE = 30;
const MAX_CLIENTS = 5_000;

function capacityReached(): never {
  throw new HTTPException(429, {
    res: Response.json(
      {
        error: "temporarily_unavailable",
        error_description: "Client registration capacity reached; retry later",
      },
      { status: 429, headers: { "Retry-After": "60" } },
    ),
  });
}

async function deleteUnusedClients() {
  await db
    .delete(oauthAppClientTable)
    .where(
      and(
        lt(
          oauthAppClientTable.createdAt,
          new Date(Date.now() - UNUSED_CLIENT_TTL_MS),
        ),
        notExists(
          db
            .select({ id: oauthAppGrantTable.id })
            .from(oauthAppGrantTable)
            .where(eq(oauthAppGrantTable.clientId, oauthAppClientTable.id)),
        ),
      ),
    );
}

export async function registerAppClient(params: {
  name: string;
  redirectUris: string[];
  confidential: boolean;
}): Promise<{ client: AppClient; secret: string | null }> {
  await deleteUnusedClients();
  const [recent] = await db
    .select({ total: count() })
    .from(oauthAppClientTable)
    .where(
      gt(
        oauthAppClientTable.createdAt,
        sql`(now() AT TIME ZONE 'utc') - interval '1 minute'`,
      ),
    );
  if ((recent?.total ?? 0) >= REGISTRATIONS_PER_MINUTE) capacityReached();
  const [total] = await db.select({ total: count() }).from(oauthAppClientTable);
  if ((total?.total ?? 0) >= MAX_CLIENTS) capacityReached();

  const secret = params.confidential
    ? newSecretToken(CLIENT_SECRET_PREFIX)
    : null;
  const [client] = await db
    .insert(oauthAppClientTable)
    .values({
      id: randomUUID(),
      name: params.name,
      redirectUris: [...params.redirectUris],
      secretHash: secret ? hashToken(secret) : null,
    })
    .returning();
  if (!client) throw new Error("OAuth client insert failed");
  return { client, secret };
}

export async function getAppClient(
  clientId: string,
): Promise<AppClient | null> {
  const [client] = await db
    .select()
    .from(oauthAppClientTable)
    .where(eq(oauthAppClientTable.id, clientId))
    .limit(1);
  return client ?? null;
}

/**
 * Confidential clients must present their secret; public clients must not
 * claim one. Returns null when the client cannot be authenticated.
 */
export async function authenticateAppClient(
  clientId: string,
  secret: string | undefined,
): Promise<AppClient | null> {
  const client = await getAppClient(clientId);
  if (!client) return null;
  if (client.secretHash === null) return secret ? null : client;
  if (!secret || !matchesHash(secret, client.secretHash)) return null;
  return client;
}
