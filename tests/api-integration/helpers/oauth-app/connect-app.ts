import { createHash, randomBytes } from "node:crypto";
import type { User } from "better-auth/types";
import { expect } from "vite-plus/test";
import { mockAuthenticatedSession } from "../auth";

// Drives the consent flow of an OAuth app against the test app.

type TestApp = {
  request: (path: string, init?: RequestInit) => Response | Promise<Response>;
};

export const redirectUri = "https://app.example.com/kaneo/callback";
export const origin = "http://localhost:5173";

export function form(params: Record<string, string>) {
  return new URLSearchParams(params).toString();
}

export function basic(clientId: string, secret: string) {
  return `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(secret)}`).toString("base64")}`;
}

export async function registerClient(app: TestApp) {
  const response = await app.request("/api/oauth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: "Light Factory",
      redirect_uris: [redirectUri],
    }),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as {
    client_id: string;
    client_secret: string;
    token_endpoint_auth_method: string;
  };
}

export async function connectApp(
  app: TestApp,
  user: User,
  workspaceId: string,
  scope?: string,
  registered?: Awaited<ReturnType<typeof registerClient>>,
) {
  const client = registered ?? (await registerClient(app));
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
    ...(scope ? { scope } : {}),
  });
  const authorize = await app.request(`/api/oauth/authorize?${query}`);
  expect(authorize.status).toBe(302);
  const consent = new URL(authorize.headers.get("location") ?? "");
  expect(consent.pathname).toBe("/oauth/authorize");
  const requestId = consent.searchParams.get("request_id") ?? "";

  const details = await app.request(
    `/api/oauth/authorize/request/${requestId}`,
  );
  expect(await details.json()).toMatchObject({
    client_name: "Light Factory",
    redirect_uri: redirectUri,
  });

  mockAuthenticatedSession(user);
  const decision = await app.request(
    `/api/oauth/authorize/request/${requestId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ approved: true, workspaceId }),
    },
  );
  expect(decision.status).toBe(200);
  const back = new URL(
    ((await decision.json()) as { redirect: string }).redirect,
  );
  expect(back.searchParams.get("state")).toBe("xyz");
  const code = back.searchParams.get("code") ?? "";

  const token = await app.request("/api/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basic(client.client_id, client.client_secret),
    },
    body: form({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  expect(token.status).toBe(200);
  const tokens = (await token.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    scope: string;
    workspace: { id: string; name: string };
    user: { id: string };
  };
  return { client, tokens };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
