import { appConnectionsPath } from "@/fetchers/oauth-app/app-connection";
import { getApiUrl } from "@/fetchers/get-api-url";
import { HttpError } from "@/lib/http-error";

/** Ends an app connection; workspace admins pass the workspace. */
export async function disconnectApp(params: {
  connectionId: string;
  workspaceId?: string;
}): Promise<void> {
  const response = await fetch(
    getApiUrl(
      `${appConnectionsPath(params.workspaceId)}/${encodeURIComponent(params.connectionId)}`,
    ),
    { method: "DELETE", credentials: "include" },
  );
  if (!response.ok) throw await HttpError.fromResponse(response);
}
