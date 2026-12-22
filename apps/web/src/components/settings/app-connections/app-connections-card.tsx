import { PlugIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";

type AppConnectionsCardProps = {
  state: "pending" | "error" | "success";
  empty: { title: ReactNode; description?: ReactNode } | null;
  children: ReactNode;
};

/** Loading, error and empty states around a list of app connections. */
export function AppConnectionsCard({
  state,
  empty,
  children,
}: AppConnectionsCardProps) {
  const { t } = useTranslation();
  return (
    <SettingsCard>
      {state === "pending" ? (
        <SettingsRowsSkeleton rows={1} withDescription />
      ) : state === "error" ? (
        <p
          role="alert"
          className="px-4 py-3.5 text-destructive-foreground text-sm"
        >
          {t("settings:appConnections.loadError")}
        </p>
      ) : empty ? (
        <SettingsEmpty
          icon={<PlugIcon />}
          title={empty.title}
          description={empty.description}
        />
      ) : (
        children
      )}
    </SettingsCard>
  );
}
