import { PlugIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { scopeLabelKeys } from "@/components/oauth-app/scope-labels";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import type { OAuthAppScope } from "@/fetchers/oauth-app/get-authorization-request";
import { formatDateMedium } from "@/lib/format";

type AppConnectionRowProps = {
  appName: string;
  /** Where or as whom the app acts: the workspace or the member. */
  context: ReactNode;
  scopes: OAuthAppScope[];
  createdAt: string;
  onDisconnect: () => void;
};

export function AppConnectionRow({
  appName,
  context,
  scopes,
  createdAt,
  onDisconnect,
}: AppConnectionRowProps) {
  const { t } = useTranslation();
  const connected = t("settings:appConnections.connected", {
    date: formatDateMedium(createdAt),
  });

  return (
    <SettingsRow
      icon={<PlugIcon />}
      title={appName}
      stack
      description={
        <span className="flex flex-col gap-0.5">
          <span className="truncate">
            {context} · {connected}
          </span>
          <span>
            {scopes.map((scope) => t(scopeLabelKeys[scope])).join(", ")}
          </span>
        </span>
      }
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDisconnect}
        aria-label={t("settings:appConnections.disconnectApp", {
          name: appName,
        })}
      >
        {t("settings:appConnections.disconnect")}
      </Button>
    </SettingsRow>
  );
}
