import { redirectUriSchema } from "../../mcp/schemas";
import { z } from "../../openapi";
import { APP_SCOPES } from "./scopes";

export const appClientRegistrationSchema = z.object({
  redirect_uris: z.array(redirectUriSchema).min(1).max(10),
  client_name: z.string().min(1).max(100).optional(),
  token_endpoint_auth_method: z
    .enum(["client_secret_basic", "client_secret_post", "none"])
    .optional()
    .openapi({
      description:
        "How the client authenticates at the token endpoint. Defaults to client_secret_basic, which issues a client secret; none registers a public client protected by PKCE alone.",
    }),
  grant_types: z
    .array(z.enum(["authorization_code", "refresh_token"]))
    .max(2)
    .optional(),
  response_types: z.array(z.literal("code")).min(1).max(1).optional(),
  scope: z.string().max(200).optional(),
});

export const appClientRegistrationResponseSchema = z
  .object({
    client_id: z.string(),
    client_secret: z.string().optional().openapi({
      description:
        "Only for confidential clients, and only in this response. Kaneo stores a hash.",
    }),
    client_secret_expires_at: z.number().optional(),
    client_id_issued_at: z.number(),
    client_name: z.string(),
    redirect_uris: z.array(z.string()),
    token_endpoint_auth_method: z.enum([
      "client_secret_basic",
      "client_secret_post",
      "none",
    ]),
    grant_types: z.array(z.enum(["authorization_code", "refresh_token"])),
    response_types: z.array(z.literal("code")),
    scope: z.string(),
  })
  .openapi("OAuthAppClientRegistration");

export const appAuthorizationQuerySchema = z.object({
  response_type: z.literal("code"),
  client_id: z.string().min(1).max(128),
  redirect_uri: redirectUriSchema,
  code_challenge: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .openapi({ description: "PKCE challenge; only S256 is accepted." }),
  code_challenge_method: z.literal("S256"),
  scope: z
    .string()
    .max(200)
    .optional()
    .openapi({
      description: `Space-separated scopes: ${APP_SCOPES.join(", ")}. Omit to request all of them.`,
    }),
  state: z.string().max(2048).optional().openapi({
    description: "Opaque client state, returned unchanged.",
  }),
});

export const appAuthorizationRequestParamSchema = z.object({
  requestId: z.string().min(1).max(128),
});

export const appAuthorizationRequestResponseSchema = z
  .object({
    client_name: z.string(),
    redirect_uri: z.string(),
    scopes: z.array(z.enum(APP_SCOPES)),
  })
  .openapi("OAuthAppAuthorizationRequest");

export const appAuthorizationDecisionSchema = z.object({
  approved: z.boolean(),
  workspaceId: z.string().min(1).max(128).optional().openapi({
    description:
      "Workspace the app is limited to. Required when approving; the signed-in user must be a member.",
  }),
});

export const appAuthorizationDecisionResponseSchema = z
  .object({ redirect: z.string() })
  .openapi("OAuthAppAuthorizationDecision");

const connectionUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

const connectionWorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

export const appTokenResponseSchema = z
  .object({
    access_token: z.string(),
    token_type: z.literal("Bearer"),
    expires_in: z.number(),
    refresh_token: z.string().openapi({
      description:
        "Single use: every refresh returns a new refresh token. Presenting a rotated refresh token again after two minutes revokes the connection.",
    }),
    scope: z.string(),
    user: connectionUserSchema.optional(),
    workspace: connectionWorkspaceSchema.optional(),
  })
  .openapi("OAuthAppTokenResponse");

export const appTokenRequestSchema = z
  .object({
    grant_type: z.enum(["authorization_code", "refresh_token"]),
    code: z.string().optional(),
    redirect_uri: z.string().optional(),
    code_verifier: z.string().optional(),
    refresh_token: z.string().optional(),
    client_id: z.string().optional(),
    client_secret: z.string().optional().openapi({
      description:
        "For client_secret_post. Prefer HTTP Basic authentication (client_secret_basic).",
    }),
  })
  .openapi("OAuthAppTokenRequest");

export const appRevokeRequestSchema = z
  .object({
    token: z.string(),
    token_type_hint: z.enum(["access_token", "refresh_token"]).optional(),
    client_id: z.string().optional(),
    client_secret: z.string().optional(),
  })
  .openapi("OAuthAppRevokeRequest");

export const appConnectionSchema = z
  .object({
    user: connectionUserSchema,
    workspace: connectionWorkspaceSchema,
    scopes: z.array(z.enum(APP_SCOPES)),
    client: z.object({ id: z.string(), name: z.string() }),
  })
  .openapi("OAuthAppConnection");
