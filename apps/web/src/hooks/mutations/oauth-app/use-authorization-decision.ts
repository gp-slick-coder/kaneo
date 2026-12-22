import { useMutation } from "@tanstack/react-query";
import { submitOAuthAppAuthorizationDecision } from "@/fetchers/oauth-app/submit-authorization-decision";
import { toast } from "@/lib/toast";

export function useOAuthAppAuthorizationDecision() {
  return useMutation({
    mutationFn: ({
      requestId,
      approved,
      workspaceId,
    }: {
      requestId: string;
      approved: boolean;
      workspaceId?: string;
    }) =>
      submitOAuthAppAuthorizationDecision(requestId, { approved, workspaceId }),
    onError: (error) => toast.error(error.message),
  });
}
