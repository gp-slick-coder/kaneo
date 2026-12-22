import { getApiUrl } from "@/fetchers/get-api-url";

export type OAuthAppScope =
  | "tasks:read"
  | "tasks:write"
  | "comments:write"
  | "webhooks:write";

export type OAuthAppAuthorizationRequest = {
  clientName: string;
  redirectUri: string;
  scopes: OAuthAppScope[];
};

export async function getOAuthAppAuthorizationRequest(
  requestId: string,
): Promise<OAuthAppAuthorizationRequest> {
  const response = await fetch(
    getApiUrl(`/oauth/authorize/request/${encodeURIComponent(requestId)}`),
    { credentials: "include" },
  );
  if (!response.ok) {
    throw new Error("This authorization request is invalid or has expired.");
  }

  const body = (await response.json()) as {
    client_name: string;
    redirect_uri: string;
    scopes: OAuthAppScope[];
  };
  return {
    clientName: body.client_name,
    redirectUri: body.redirect_uri,
    scopes: body.scopes,
  };
}
