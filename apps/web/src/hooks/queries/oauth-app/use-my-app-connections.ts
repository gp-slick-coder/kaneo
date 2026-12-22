import { useQuery } from "@tanstack/react-query";
import { listMyAppConnections } from "@/fetchers/oauth-app/list-app-connections";
import { appConnectionKeys } from "@/hooks/queries/oauth-app/app-connection-keys";

export function useMyAppConnections() {
  return useQuery({
    queryKey: appConnectionKeys.mine(),
    queryFn: listMyAppConnections,
  });
}
