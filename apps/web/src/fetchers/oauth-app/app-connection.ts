import type { OAuthAppScope } from "@/fetchers/oauth-app/get-authorization-request";

type AppConnectionBase = {
  id: string;
  client: { id: string; name: string };
  scopes: OAuthAppScope[];
  createdAt: string;
};

/** An app the signed-in user connected, in one of their workspaces. */
export type MyAppConnection = AppConnectionBase & {
  workspace: { id: string; name: string; slug: string };
};

/** An app connected to the workspace, acting as one of its members. */
export type WorkspaceAppConnection = AppConnectionBase & {
  user: { id: string; name: string; email: string };
};

/** Connections of a workspace when it is given, else the user's own. */
export function appConnectionsPath(workspaceId?: string) {
  return workspaceId
    ? `/workspace/${encodeURIComponent(workspaceId)}/app-connections`
    : "/oauth/grants";
}
