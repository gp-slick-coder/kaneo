import { APP_SCOPES } from "./scopes";

/** RFC 8414 metadata for the issuer `<api>/api/oauth`. */
export function appOAuthMetadata(baseUrl: string) {
  const issuer = `${baseUrl}/api/oauth`;
  return {
    issuer,
    authorization_endpoint: `${issuer}/authorize`,
    token_endpoint: `${issuer}/token`,
    registration_endpoint: `${issuer}/register`,
    revocation_endpoint: `${issuer}/revoke`,
    scopes_supported: [...APP_SCOPES],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: [
      "client_secret_basic",
      "client_secret_post",
      "none",
    ],
    revocation_endpoint_auth_methods_supported: [
      "client_secret_basic",
      "client_secret_post",
      "none",
    ],
  };
}

export const appOAuthMetadataPath =
  "/.well-known/oauth-authorization-server/api/oauth";
