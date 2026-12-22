import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { useDisconnectApp } from "@/hooks/mutations/oauth-app/use-disconnect-app";
import { toast } from "@/lib/toast";

export type DisconnectTarget = {
  connectionId: string;
  appName: string;
  /** Set when a workspace admin ends someone else's connection. */
  workspaceId?: string;
};

type DisconnectAppDialogProps = {
  target: DisconnectTarget | null;
  onClose: () => void;
};

export function DisconnectAppDialog({
  target,
  onClose,
}: DisconnectAppDialogProps) {
  const { t } = useTranslation();
  const { mutateAsync: disconnect, isPending } = useDisconnectApp();
  const name = target?.appName ?? "";

  const handleConfirm = async () => {
    if (!target) return;
    try {
      await disconnect({
        connectionId: target.connectionId,
        workspaceId: target.workspaceId,
      });
      toast.success(t("settings:appConnections.toastDisconnected", { name }));
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:appConnections.toastDisconnectError"),
      );
    }
  };

  return (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      title={t("settings:appConnections.confirmTitle", { name })}
      description={t("settings:appConnections.confirmDescription", { name })}
      confirmLabel={t("settings:appConnections.disconnect")}
      pendingLabel={t("settings:appConnections.disconnecting")}
      pending={isPending}
      onConfirm={handleConfirm}
    />
  );
}
