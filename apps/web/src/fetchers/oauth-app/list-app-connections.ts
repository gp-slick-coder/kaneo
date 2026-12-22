import {
  appConnectionsPath,
  type MyAppConnection,
  type WorkspaceAppConnection,
} from "@/fetchers/oauth-app/app-connection";
import { getApiUrl } from "@/fetchers/get-api-url";
import { HttpError } from "@/lib/http-error";

async function listAppConnections<T>(path: string): Promise<T[]> {
  const response = await fetch(getApiUrl(path), { credentials: "include" });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()) as T[];
}

export function listMyAppConnections() {
  return listAppConnections<MyAppConnection>(appConnectionsPath());
}

export function listWorkspaceAppConnections(workspaceId: string) {
  return listAppConnections<WorkspaceAppConnection>(
    appConnectionsPath(workspaceId),
  );
}
