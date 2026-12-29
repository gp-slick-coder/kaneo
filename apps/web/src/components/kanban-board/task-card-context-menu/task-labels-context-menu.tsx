import { Tag } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { SelectionLabelsContextMenuItems } from "./selection-labels-context-menu-items";
import { TaskLabelsContextMenuItems } from "./task-labels-context-menu-items";
import type { SelectionChange } from "./use-apply-to-selection";

export function TaskLabelsContextMenu({
  taskId,
  workspaceId,
  applyToSelection,
  appliesToSelection,
}: {
  taskId: string;
  workspaceId: string;
  applyToSelection?: (change: SelectionChange) => Promise<void> | null;
  appliesToSelection?: () => boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Asked when the menu renders, so that rows do not follow the selection.
  const addsToSelection = appliesToSelection?.() ?? false;

  return (
    <ContextMenuSub open={open} onOpenChange={setOpen}>
      <ContextMenuSubTrigger>
        <Tag className="size-3.5 text-muted-foreground" />
        <span>
          {addsToSelection
            ? t("tasks:bulk.addLabel")
            : t("tasks:properties.labels")}
        </span>
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="w-56">
        {open &&
          (addsToSelection && applyToSelection ? (
            <SelectionLabelsContextMenuItems
              taskId={taskId}
              workspaceId={workspaceId}
              applyToSelection={applyToSelection}
            />
          ) : (
            <TaskLabelsContextMenuItems
              taskId={taskId}
              workspaceId={workspaceId}
            />
          ))}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
