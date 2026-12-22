import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db, { schema } from "../../database";
import { consumeState, getState, putState } from "../../mcp/oauth-store";
import { getUserSession } from "../../utils/get-user-session";
import { getAppClient } from "./clients";
import { type AppScope, parseScopes } from "./scopes";

const clientUrl = process.env.KANEO_CLIENT_URL || "http://localhost:5173";
const REQUEST_TTL_MS = 10 * 60 * 1000;
const CODE_TTL_MS = 5 * 60 * 1000;

type AuthorizationRequest = {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: AppScope[];
  state?: string;
};

export type AuthorizationCode = {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: AppScope[];
  userId: string;
  workspaceId: string;
};

function oauthError(status: 400 | 401 | 403 | 404, error: string): never {
  throw new HTTPException(status, {
    res: Response.json({ error }, { status }),
  });
}

function redirectTo(
  request: Pick<AuthorizationRequest, "redirectUri" | "state">,
  params: Record<string, string>,
) {
  const url = new URL(request.redirectUri);
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, value);
  if (request.state !== undefined) url.searchParams.set("state", request.state);
  return url.toString();
}

export async function beginAppAuthorization(input: {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope?: string;
  state?: string;
}): Promise<string> {
  const client = await getAppClient(input.client_id);
  if (!client) oauthError(400, "invalid_client");
  // Never redirect to an unregistered URI, not even with an error.
  if (!client.redirectUris.includes(input.redirect_uri))
    oauthError(400, "invalid_redirect_uri");
  const scopes = parseScopes(input.scope);
  if (!scopes)
    return redirectTo(
      { redirectUri: input.redirect_uri, state: input.state },
      { error: "invalid_scope" },
    );

  const requestId = randomUUID();
  await putState(
    "app-request",
    requestId,
    {
      clientId: client.id,
      redirectUri: input.redirect_uri,
      codeChallenge: input.code_challenge,
      scopes,
      state: input.state,
    } satisfies AuthorizationRequest,
    new Date(Date.now() + REQUEST_TTL_MS),
  );
  const consentUrl = new URL("/oauth/authorize", clientUrl);
  consentUrl.searchParams.set("request_id", requestId);
  return consentUrl.toString();
}

export async function getAppAuthorizationRequest(requestId: string) {
  const request = await getState<AuthorizationRequest>(
    "app-request",
    requestId,
  );
  if (!request) oauthError(404, "invalid_or_expired_request");
  const client = await getAppClient(request.clientId);
  if (!client) oauthError(400, "invalid_client");
  return {
    client_name: client.name,
    redirect_uri: request.redirectUri,
    scopes: request.scopes,
  };
}

function isTrustedConsentOrigin(origin: string | undefined) {
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(clientUrl).origin;
  } catch {
    return false;
  }
}

/** The approver must be a member of the workspace the app will be limited to. */
async function assertWorkspaceMember(userId: string, workspaceId: string) {
  const [member] = await db
    .select({ id: schema.workspaceUserTable.id })
    .from(schema.workspaceUserTable)
    .innerJoin(
      schema.workspaceTable,
      eq(schema.workspaceTable.id, schema.workspaceUserTable.workspaceId),
    )
    .where(
      and(
        eq(schema.workspaceUserTable.userId, userId),
        eq(schema.workspaceUserTable.workspaceId, workspaceId),
        isNull(schema.workspaceTable.archivedAt),
      ),
    )
    .limit(1);
  if (!member) oauthError(404, "workspace_not_found");
}

export async function decideAppAuthorizationRequest(params: {
  requestId: string;
  approved: boolean;
  workspaceId?: string;
  headers: Headers;
  origin?: string;
}): Promise<string> {
  if (!isTrustedConsentOrigin(params.origin)) oauthError(403, "invalid_origin");
  const session = await getUserSession(params.headers);
  if (!session?.user?.id) oauthError(401, "unauthorized");

  const request = await getState<AuthorizationRequest>(
    "app-request",
    params.requestId,
  );
  if (!request) oauthError(404, "invalid_or_expired_request");
  const client = await getAppClient(request.clientId);
  if (!client?.redirectUris.includes(request.redirectUri))
    oauthError(400, "invalid_client");

  if (!params.approved) {
    if (!(await consumeState("app-request", params.requestId)))
      oauthError(404, "invalid_or_expired_request");
    return redirectTo(request, { error: "access_denied" });
  }

  if (!params.workspaceId) oauthError(400, "invalid_request");
  await assertWorkspaceMember(session.user.id, params.workspaceId);

  const code = randomUUID();
  await putState(
    "app-code",
    code,
    {
      clientId: request.clientId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      scopes: request.scopes,
      userId: session.user.id,
      workspaceId: params.workspaceId,
    } satisfies AuthorizationCode,
    new Date(Date.now() + CODE_TTL_MS),
    params.requestId,
  );
  return redirectTo(request, { code });
}

export async function consumeAuthorizationCode(code: string) {
  return consumeState<AuthorizationCode>("app-code", code);
}
