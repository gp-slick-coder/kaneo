import { useQuery } from "@tanstack/react-query";
import { listWorkspaceAppConnections } from "@/fetchers/oauth-app/list-app-connections";
import { appConnectionKeys } from "@/hooks/queries/oauth-app/app-connection-keys";

export function useWorkspaceAppConnections(workspaceId: string | undefined) {
  return useQuery({
    queryKey: appConnectionKeys.workspace(workspaceId),
    queryFn: () => listWorkspaceAppConnections(workspaceId as string),
    enabled: Boolean(workspaceId),
  });
}
