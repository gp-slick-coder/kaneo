import type { Context } from "hono";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { oauthRequestBounds } from "../../mcp/request-bounds";
import { oauthErrorSchema } from "../../mcp/schemas";
import { apiRouter, createRoute, jsonResponse } from "../../openapi";
import {
  beginAppAuthorization,
  decideAppAuthorizationRequest,
  getAppAuthorizationRequest,
} from "./authorization";
import { authenticateAppClient, registerAppClient } from "./clients";

// These routes share the /oauth prefix with upstream's oauth module
// (/oauth/id-token) and sit next to the MCP OAuth server. Hono answers with
// the first registered match, so after an upstream merge check that no
// upstream route claims the same method and path.
import { readClientCredentials } from "./client-credentials";
import { appOAuthMetadata, appOAuthMetadataPath } from "./metadata";
import { parseScopes } from "./scopes";
import {
  appAuthorizationDecisionResponseSchema,
  appAuthorizationDecisionSchema,
  appAuthorizationQuerySchema,
  appAuthorizationRequestParamSchema,
  appAuthorizationRequestResponseSchema,
  appClientRegistrationResponseSchema,
  appClientRegistrationSchema,
  appRevokeRequestSchema,
  appTokenRequestSchema,
  appTokenResponseSchema,
} from "./schemas";
import {
  exchangeAuthorizationCode,
  refreshAppTokens,
  revokeAppToken,
} from "./token-grants";

export const publicApiUrl = (
  process.env.KANEO_API_URL || "http://localhost:1337"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/+$/, "");

const tag = "OAuth apps";
const jsonError = (description: string) =>
  jsonResponse(description, oauthErrorSchema);

type ValidationResult = { success: boolean; error?: { issues: unknown[] } };

// OAuth clients parse RFC 6749 / RFC 7591 error bodies, not the API's shape.
const oauthValidationHook =
  (error: "invalid_request" | "invalid_client_metadata") =>
  (result: ValidationResult): undefined => {
    if (result.success) return;
    const issue = result.error?.issues[0] as
      | { path?: PropertyKey[]; message?: string }
      | undefined;
    const field = issue?.path?.map(String).join(".");
    throw new HTTPException(400, {
      res: Response.json(
        {
          error: field?.startsWith("redirect_uri")
            ? "invalid_redirect_uri"
            : error,
          error_description: issue
            ? `${field || "request"}: ${issue.message}`
            : "Invalid request",
        },
        { status: 400 },
      ),
    });
  };

const noStore = { "Cache-Control": "no-store", Pragma: "no-cache" };

async function readParams(c: Context): Promise<Record<string, unknown> | null> {
  try {
    const contentType = c.req.header("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded"))
      return Object.fromEntries(new URLSearchParams(await c.req.text()));
    const input: unknown = await c.req.json();
    if (!input || typeof input !== "object" || Array.isArray(input))
      return null;
    return input as Record<string, unknown>;
  } catch {
    return null;
  }
}

function invalidClient(c: Context, basic: boolean) {
  if (basic) c.header("WWW-Authenticate", 'Basic realm="kaneo"');
  return c.json({ error: "invalid_client" }, 401, noStore);
}

const shortString = (value: unknown, max: number) =>
  typeof value === "string" && value.length > 0 && value.length <= max
    ? value
    : null;

const registerRoute = createRoute({
  method: "post",
  operationId: "registerOAuthAppClient",
  path: "/oauth/register",
  tags: [tag],
  summary: "Register OAuth app",
  description:
    "RFC 7591 dynamic client registration for apps that act on a user's behalf in one workspace. Confidential clients (the default) get a client secret once; public clients rely on PKCE. A client that never completes a connection is removed after 7 days; a connected one is kept, so a hosted app can register once and reuse its credentials.",
  security: [],
  request: {
    body: {
      required: true,
      content: {
        "application/json": { schema: appClientRegistrationSchema },
      },
    },
  },
  responses: {
    201: jsonResponse("Registered client", appClientRegistrationResponseSchema),
    400: jsonError("Invalid client metadata"),
    429: jsonError("Too many registrations; retry later"),
  },
});

const authorizeRoute = createRoute({
  method: "get",
  operationId: "authorizeOAuthApp",
  path: "/oauth/authorize",
  tags: [tag],
  summary: "Start app authorization",
  description:
    "Begin an authorization code flow with PKCE (S256). Redirects the browser to Kaneo's consent page, where the user signs in, picks the workspace the app is limited to, and approves or denies.",
  security: [],
  request: { query: appAuthorizationQuerySchema },
  responses: {
    302: { description: "Redirect to the consent page or back to the app" },
    400: jsonError("Invalid authorization request"),
  },
});

const getRequestRoute = createRoute({
  method: "get",
  operationId: "getOAuthAppAuthorizationRequest",
  path: "/oauth/authorize/request/{requestId}",
  tags: [tag],
  summary: "Get app consent request",
  description:
    "The app name, redirect URI and requested scopes of a pending consent request, for the consent page.",
  security: [],
  request: { params: appAuthorizationRequestParamSchema },
  responses: {
    200: jsonResponse(
      "Authorization request details",
      appAuthorizationRequestResponseSchema,
    ),
    400: jsonError("Invalid OAuth client"),
    404: jsonError("Unknown or expired authorization request"),
  },
});

const decideRequestRoute = createRoute({
  method: "post",
  operationId: "decideOAuthAppAuthorizationRequest",
  path: "/oauth/authorize/request/{requestId}",
  tags: [tag],
  summary: "Decide app consent request",
  description:
    "Approve (for one workspace the signed-in user belongs to) or deny a pending consent request. Requires a browser session from the Kaneo web app.",
  request: {
    params: appAuthorizationRequestParamSchema,
    body: {
      required: true,
      content: {
        "application/json": { schema: appAuthorizationDecisionSchema },
      },
    },
  },
  responses: {
    200: jsonResponse(
      "Where to send the browser next",
      appAuthorizationDecisionResponseSchema,
    ),
    400: jsonError("Invalid request or OAuth client"),
    401: jsonError("Authentication required"),
    403: jsonError("Untrusted request origin"),
    404: jsonError("Unknown request, or workspace the user is not a member of"),
  },
});

const tokenRoute = createRoute({
  method: "post",
  operationId: "getOAuthAppToken",
  path: "/oauth/token",
  tags: [tag],
  summary: "Get app tokens",
  description:
    "Exchange an authorization code (with its PKCE verifier) or a refresh token for a one-hour access token and a new refresh token. Confidential clients authenticate with HTTP Basic or client_secret in the body. The response also names the user and workspace the app is connected to.",
  security: [],
  request: {
    body: {
      required: true,
      content: {
        "application/x-www-form-urlencoded": { schema: appTokenRequestSchema },
        "application/json": { schema: appTokenRequestSchema },
      },
    },
  },
  responses: {
    200: jsonResponse("Tokens", appTokenResponseSchema),
    400: jsonError("Invalid request or grant"),
    401: jsonError("Client authentication failed"),
  },
});

const revokeRoute = createRoute({
  method: "post",
  operationId: "revokeOAuthAppToken",
  path: "/oauth/revoke",
  tags: [tag],
  summary: "Revoke app connection",
  description:
    "RFC 7009 token revocation. Revoking the access or the refresh token disconnects the app: all its tokens for this connection stop working and the webhook subscriptions it created are deleted. Unknown tokens are accepted silently.",
  security: [],
  request: {
    body: {
      required: true,
      content: {
        "application/x-www-form-urlencoded": { schema: appRevokeRequestSchema },
        "application/json": { schema: appRevokeRequestSchema },
      },
    },
  },
  responses: {
    200: { description: "Revoked, or the token was unknown" },
    400: jsonError("Invalid request"),
    401: jsonError("Client authentication failed"),
  },
});

const routes = apiRouter();
for (const path of [
  "/oauth/register",
  "/oauth/authorize",
  "/oauth/authorize/request/*",
  "/oauth/token",
  "/oauth/revoke",
]) {
  routes.use(path, oauthRequestBounds);
}

routes
  .openapi(
    registerRoute,
    async (c) => {
      const input = c.req.valid("json");
      if (
        input.grant_types &&
        !input.grant_types.includes("authorization_code")
      )
        throw new HTTPException(400, {
          res: Response.json(
            {
              error: "invalid_client_metadata",
              error_description: "grant_types must include authorization_code",
            },
            { status: 400 },
          ),
        });
      const scopes = parseScopes(input.scope);
      if (!scopes)
        throw new HTTPException(400, {
          res: Response.json(
            { error: "invalid_client_metadata", error_description: "scope" },
            { status: 400 },
          ),
        });
      const authMethod =
        input.token_endpoint_auth_method ?? "client_secret_basic";
      const { client, secret } = await registerAppClient({
        name: input.client_name ?? "OAuth app",
        redirectUris: input.redirect_uris,
        confidential: authMethod !== "none",
      });
      return c.json(
        {
          client_id: client.id,
          ...(secret
            ? { client_secret: secret, client_secret_expires_at: 0 }
            : {}),
          client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
          client_name: client.name,
          redirect_uris: client.redirectUris,
          token_endpoint_auth_method: authMethod,
          grant_types: [
            "authorization_code" as const,
            "refresh_token" as const,
          ],
          response_types: ["code" as const],
          scope: scopes.join(" "),
        },
        201,
        noStore,
      );
    },
    oauthValidationHook("invalid_client_metadata"),
  )
  .openapi(
    authorizeRoute,
    async (c) => c.redirect(await beginAppAuthorization(c.req.valid("query"))),
    oauthValidationHook("invalid_request"),
  )
  .openapi(
    getRequestRoute,
    async (c) =>
      c.json(
        await getAppAuthorizationRequest(c.req.valid("param").requestId),
        200,
      ),
    oauthValidationHook("invalid_request"),
  )
  .openapi(
    decideRequestRoute,
    async (c) => {
      const decision = c.req.valid("json");
      const redirect = await decideAppAuthorizationRequest({
        requestId: c.req.valid("param").requestId,
        approved: decision.approved,
        workspaceId: decision.workspaceId,
        headers: c.req.raw.headers,
        origin: c.req.header("origin"),
      });
      return c.json({ redirect }, 200);
    },
    oauthValidationHook("invalid_request"),
  );

// The token and revocation endpoints read form bodies by hand: OAuth errors
// must use RFC 6749 codes, and both form and JSON bodies are accepted.
routes.post(tokenRoute.path, async (c) => {
  const params = await readParams(c);
  if (!params) return c.json({ error: "invalid_request" }, 400, noStore);
  const credentials = readClientCredentials(
    c.req.header("authorization"),
    params,
  );
  if (!credentials) return c.json({ error: "invalid_client" }, 401, noStore);
  const client = await authenticateAppClient(
    credentials.clientId,
    credentials.clientSecret,
  );
  if (!client) return invalidClient(c, credentials.basic);

  if (params.grant_type === "authorization_code") {
    const code = shortString(params.code, 128);
    const verifier = shortString(params.code_verifier, 128);
    const redirectUri = shortString(params.redirect_uri, 2048);
    if (!code || !verifier || !redirectUri)
      return c.json({ error: "invalid_request" }, 400, noStore);
    const result = await exchangeAuthorizationCode(client, {
      code,
      codeVerifier: verifier,
      redirectUri,
    });
    if (!result) return c.json({ error: "invalid_grant" }, 400, noStore);
    return c.json(result, 200, noStore);
  }
  if (params.grant_type === "refresh_token") {
    const refreshToken = shortString(params.refresh_token, 256);
    if (!refreshToken)
      return c.json({ error: "invalid_request" }, 400, noStore);
    const result = await refreshAppTokens(client, refreshToken);
    if (!result) return c.json({ error: "invalid_grant" }, 400, noStore);
    return c.json(result, 200, noStore);
  }
  return c.json({ error: "unsupported_grant_type" }, 400, noStore);
});

routes.post(revokeRoute.path, async (c) => {
  const params = await readParams(c);
  const token = shortString(params?.token, 256);
  if (!params || !token)
    return c.json({ error: "invalid_request" }, 400, noStore);
  const credentials = readClientCredentials(
    c.req.header("authorization"),
    params,
  );
  if (!credentials) return c.json({ error: "invalid_client" }, 401, noStore);
  const client = await authenticateAppClient(
    credentials.clientId,
    credentials.clientSecret,
  );
  if (!client) return invalidClient(c, credentials.basic);
  await revokeAppToken(client, token);
  return c.body(null, 200, noStore);
});

// Document the hand-parsed endpoints without letting a validator answer first.
routes.openAPIRegistry.registerPath(tokenRoute);
routes.openAPIRegistry.registerPath(revokeRoute);

// Also served under /api for deployments that only proxy that prefix.
routes.get(appOAuthMetadataPath, (c) => c.json(appOAuthMetadata(publicApiUrl)));

export default routes;

export function appOAuthWellKnownRoutes(baseUrl: string) {
  const wellKnown = new Hono();
  wellKnown.get(appOAuthMetadataPath, (c) => c.json(appOAuthMetadata(baseUrl)));
  return wellKnown;
}
