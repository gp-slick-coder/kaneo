import {
  createFileRoute,
  useNavigate,
  useSearch,
} from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import { AuthDetails } from "@/components/auth/auth-details";
import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton";
import { AuthPage } from "@/components/auth/auth-page";
import { SignedInAccount } from "@/components/auth/signed-in-account";
import { useSettledSession } from "@/components/auth/use-settled-session";
import { ScopeList } from "@/components/oauth-app/scope-list";
import { WorkspacePicker } from "@/components/oauth-app/workspace-picker";
import PageTitle from "@/components/page-title";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useOAuthAppAuthorizationDecision } from "@/hooks/mutations/oauth-app/use-authorization-decision";
import { useOAuthAppAuthorizationRequest } from "@/hooks/queries/oauth-app/use-authorization-request";
import useGetWorkspaces from "@/hooks/queries/workspace/use-get-workspaces";
import { useSwitchAccount } from "@/hooks/use-switch-account";

const authorizationSearchSchema = z.object({
  request_id: z.string().optional(),
});

export const Route = createFileRoute("/oauth/authorize")({
  component: OAuthAppAuthorizePage,
  validateSearch: authorizationSearchSchema,
});

function OAuthAppAuthorizePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = useSearch({ from: "/oauth/authorize" });
  const requestId = search.request_id ?? "";
  const request = useOAuthAppAuthorizationRequest(requestId);
  const decision = useOAuthAppAuthorizationDecision();
  const { session, isLoading: isSessionPending } = useSettledSession();
  const returnPath = `/oauth/authorize?request_id=${encodeURIComponent(requestId)}`;
  const { switchAccount, isSwitching } = useSwitchAccount(returnPath);
  const workspaces = useGetWorkspaces();
  const [chosenWorkspaceId, setChosenWorkspaceId] = useState("");
  const pageTitle = <PageTitle title={t("auth:oauthApp.title")} />;

  if (!requestId || request.isError) {
    return (
      <>
        {pageTitle}
        <AuthPage
          title={t("auth:mcp.expired.title")}
          description={t("auth:oauthApp.expiredDescription")}
        />
      </>
    );
  }

  if (request.isLoading || isSessionPending) {
    return (
      <>
        {pageTitle}
        <AuthPage title={t("auth:oauthApp.title")}>
          <AuthFormSkeleton />
        </AuthPage>
      </>
    );
  }

  if (!session?.user) {
    return (
      <>
        {pageTitle}
        <AuthPage
          title={t("auth:mcp.signIn.title")}
          description={t("auth:mcp.signIn.description")}
        >
          <Button
            size="lg"
            className="w-full"
            onClick={() =>
              void navigate({
                to: "/auth/sign-in",
                search: { redirect: returnPath },
              })
            }
          >
            {t("auth:mcp.signIn.submit")}
          </Button>
        </AuthPage>
      </>
    );
  }

  const workspaceOptions = (workspaces.data ?? []).map(({ id, name }) => ({
    id,
    name,
  }));
  const workspaceId =
    chosenWorkspaceId ||
    (workspaceOptions.length === 1 ? (workspaceOptions[0]?.id ?? "") : "");

  const submitDecision = (approved: boolean) => {
    decision.mutate(
      { requestId, approved, workspaceId: approved ? workspaceId : undefined },
      { onSuccess: (redirect) => window.location.assign(redirect) },
    );
  };

  return (
    <>
      {pageTitle}
      <AuthPage
        title={t("auth:oauthApp.title")}
        description={t("auth:oauthApp.description")}
      >
        <div className="flex flex-col gap-4">
          <AuthDetails
            rows={[
              {
                label: t("auth:mcp.authorize.client"),
                value: (
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">
                      {request.data?.clientName}
                    </span>
                    <Badge variant="outline">
                      {t("auth:mcp.authorize.selfReported")}
                    </Badge>
                  </span>
                ),
              },
              {
                label: t("auth:oauthApp.permissions"),
                value: <ScopeList scopes={request.data?.scopes ?? []} />,
              },
              {
                label: t("auth:mcp.authorize.redirect"),
                value: request.data?.redirectUri,
                mono: true,
              },
              {
                label: t("auth:mcp.authorize.signedInAs"),
                value: (
                  <SignedInAccount
                    email={session.user.email}
                    disabled={decision.isPending || isSwitching}
                    onSwitch={() => void switchAccount()}
                  />
                ),
              },
            ]}
          />
          {workspaces.isLoading ? null : workspaceOptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("auth:oauthApp.noWorkspace")}
            </p>
          ) : (
            <WorkspacePicker
              workspaces={workspaceOptions}
              value={workspaceId}
              onChange={setChosenWorkspaceId}
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="lg"
              loading={decision.isPending && !decision.variables?.approved}
              disabled={decision.isPending || isSwitching}
              onClick={() => submitDecision(false)}
            >
              {t("auth:mcp.authorize.deny")}
            </Button>
            <Button
              size="lg"
              loading={decision.isPending && decision.variables?.approved}
              disabled={decision.isPending || isSwitching || !workspaceId}
              onClick={() => submitDecision(true)}
            >
              {t("auth:mcp.authorize.allow")}
            </Button>
          </div>
        </div>
      </AuthPage>
    </>
  );
}
