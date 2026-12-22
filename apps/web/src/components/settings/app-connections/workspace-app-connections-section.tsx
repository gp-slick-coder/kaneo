import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppConnectionRow } from "@/components/settings/app-connections/app-connection-row";
import { AppConnectionsCard } from "@/components/settings/app-connections/app-connections-card";
import {
  DisconnectAppDialog,
  type DisconnectTarget,
} from "@/components/settings/app-connections/disconnect-app-dialog";
import { SettingsSection } from "@/components/settings/settings-section";
import { useWorkspaceAppConnections } from "@/hooks/queries/oauth-app/use-workspace-app-connections";

/** Every app connected to the workspace, for members who manage settings. */
export function WorkspaceAppConnectionsSection({
  workspaceId,
}: {
  workspaceId: string | undefined;
}) {
  const { t } = useTranslation();
  const { data = [], status } = useWorkspaceAppConnections(workspaceId);
  const [target, setTarget] = useState<DisconnectTarget | null>(null);

  return (
    <SettingsSection
      title={t("settings:appConnections.title")}
      description={t("settings:appConnections.workspaceDescription")}
    >
      <AppConnectionsCard
        state={status}
        empty={
          data.length === 0
            ? { title: t("settings:appConnections.workspaceEmptyTitle") }
            : null
        }
      >
        {data.map((connection) => (
          <AppConnectionRow
            key={connection.id}
            appName={connection.client.name}
            context={t("settings:appConnections.actsAs", {
              name: connection.user.name || connection.user.email,
            })}
            scopes={connection.scopes}
            createdAt={connection.createdAt}
            onDisconnect={() =>
              setTarget({
                connectionId: connection.id,
                appName: connection.client.name,
                workspaceId,
              })
            }
          />
        ))}
      </AppConnectionsCard>
      <DisconnectAppDialog target={target} onClose={() => setTarget(null)} />
    </SettingsSection>
  );
}
