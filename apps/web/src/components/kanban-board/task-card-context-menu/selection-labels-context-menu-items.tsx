import { useTranslation } from "react-i18next";
import { ContextMenuItem } from "@/components/ui/context-menu";
import useGetLabelsByWorkspace from "@/hooks/queries/label/use-get-labels-by-workspace";
import { getTaskLabelOptions } from "@/lib/get-task-label-options";
import { resolveLabelColor } from "@/lib/label-color";
import { toast } from "@/lib/toast";
import type { SelectionChange } from "./use-apply-to-selection";

/**
 * Offers the clicked task's label options for the whole selection. Selected
 * tasks can differ in their labels, so picking one only ever adds it.
 */
export function SelectionLabelsContextMenuItems({
  taskId,
  workspaceId,
  applyToSelection,
}: {
  taskId: string;
  workspaceId: string;
  applyToSelection: (change: SelectionChange) => Promise<void> | null;
}) {
  const { t } = useTranslation();
  const workspaceLabels = useGetLabelsByWorkspace(workspaceId);

  if (workspaceLabels.isError) {
    return (
      <ContextMenuItem
        closeOnClick={false}
        onClick={() => void workspaceLabels.refetch()}
      >
        {t("settings:workspaceLabels.loadError")}
      </ContextMenuItem>
    );
  }

  if (workspaceLabels.isLoading) {
    return (
      <ContextMenuItem disabled>{t("common:empty.loading")}</ContextMenuItem>
    );
  }

  const labels = getTaskLabelOptions(workspaceLabels.data ?? [], taskId);
  if (labels.length === 0) {
    return (
      <ContextMenuItem disabled>
        {t("tasks:popover.labels.empty")}
      </ContextMenuItem>
    );
  }

  const addLabel = async (labelId: string) => {
    try {
      await applyToSelection({ field: "label", value: labelId });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("tasks:bulk.addLabelError"),
      );
    }
  };

  return labels.map((label) => (
    <ContextMenuItem key={label.id} onClick={() => void addLabel(label.id)}>
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: resolveLabelColor(label.color) }}
      />
      <span className="truncate">{label.name}</span>
    </ContextMenuItem>
  ));
}
