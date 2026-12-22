import { getApiUrl } from "@/fetchers/get-api-url";

export async function submitOAuthAppAuthorizationDecision(
  requestId: string,
  decision: { approved: boolean; workspaceId?: string },
): Promise<string> {
  const response = await fetch(
    getApiUrl(`/oauth/authorize/request/${encodeURIComponent(requestId)}`),
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(decision),
    },
  );
  if (!response.ok) {
    throw new Error("Could not complete the authorization request.");
  }

  const body = (await response.json()) as { redirect: string };
  return body.redirect;
}
