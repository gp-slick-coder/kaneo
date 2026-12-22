import { useMutation, useQueryClient } from "@tanstack/react-query";
import { disconnectApp } from "@/fetchers/oauth-app/disconnect-app";
import { appConnectionKeys } from "@/hooks/queries/oauth-app/app-connection-keys";

export function useDisconnectApp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disconnectApp,
    // The user's own list and the workspace overview can show the same one.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: appConnectionKeys.all }),
  });
}
