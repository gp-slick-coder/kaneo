import { useQuery } from "@tanstack/react-query";
import { getOAuthAppAuthorizationRequest } from "@/fetchers/oauth-app/get-authorization-request";

export function useOAuthAppAuthorizationRequest(requestId: string) {
  return useQuery({
    queryKey: ["oauth-app-authorization-request", requestId],
    queryFn: () => getOAuthAppAuthorizationRequest(requestId),
    enabled: Boolean(requestId),
    retry: false,
  });
}
