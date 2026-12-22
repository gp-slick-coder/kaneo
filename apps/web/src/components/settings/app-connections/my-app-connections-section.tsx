import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppConnectionRow } from "@/components/settings/app-connections/app-connection-row";
import { AppConnectionsCard } from "@/components/settings/app-connections/app-connections-card";
import {
  DisconnectAppDialog,
  type DisconnectTarget,
} from "@/components/settings/app-connections/disconnect-app-dialog";
import { SettingsSection } from "@/components/settings/settings-section";
import { useMyAppConnections } from "@/hooks/queries/oauth-app/use-my-app-connections";

/** The apps the signed-in user connected, across their workspaces. */
export function MyAppConnectionsSection() {
  const { t } = useTranslation();
  const { data = [], status } = useMyAppConnections();
  const [target, setTarget] = useState<DisconnectTarget | null>(null);

  return (
    <SettingsSection
      title={t("settings:appConnections.title")}
      description={t("settings:appConnections.mineDescription")}
    >
      <AppConnectionsCard
        state={status}
        empty={
          data.length === 0
            ? {
                title: t("settings:appConnections.emptyTitle"),
                description: t("settings:appConnections.emptyDescription"),
              }
            : null
        }
      >
        {data.map((connection) => (
          <AppConnectionRow
            key={connection.id}
            appName={connection.client.name}
            context={connection.workspace.name}
            scopes={connection.scopes}
            createdAt={connection.createdAt}
            onDisconnect={() =>
              setTarget({
                connectionId: connection.id,
                appName: connection.client.name,
              })
            }
          />
        ))}
      </AppConnectionsCard>
      <DisconnectAppDialog target={target} onClose={() => setTarget(null)} />
    </SettingsSection>
  );
}
