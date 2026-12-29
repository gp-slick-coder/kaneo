import { useTranslation } from "react-i18next";
import type { TaskSelectionStore } from "@/components/project/task-view-keys/task-selection";
import { useBulkOperations } from "@/hooks/mutations/task/use-bulk-operations";

export type SelectionChange =
  | { field: "status" | "priority" | "userId"; value: string }
  | { field: "dueDate"; value: string | null };

/**
 * Lets context menu changes reach the whole selection when the clicked task is
 * one of several selected tasks. `applyToSelection` returns null when the change
 * concerns only the clicked task, so the caller updates it on its own.
 */
export function useApplyToSelection(
  taskId: string,
  selection?: TaskSelectionStore,
) {
  const { t } = useTranslation();
  const operations = useBulkOperations();

  const apply = (taskIds: string[], change: SelectionChange) => {
    switch (change.field) {
      case "status":
        // Archiving also has to fail when not every selected task was archived.
        return change.value === "archived"
          ? operations.bulkArchive(taskIds).catch((cause) => {
              // The menu shows this message; use the bulk bar's wording.
              throw new Error(t("tasks:bulk.archiveError"), { cause });
            })
          : operations.bulkChangeStatus({ taskIds, status: change.value });
      case "priority":
        return operations.bulkPriority({ taskIds, priority: change.value });
      case "userId":
        return operations.bulkAssign({ taskIds, userId: change.value });
      case "dueDate":
        return operations.bulkDueDate({ taskIds, dueDate: change.value });
    }
  };

  // Read on demand, so that rows do not re-render with every selection change.
  const multiSelection = () => {
    const state = selection?.getState();
    if (!state) return null;
    const { selectionTokens } = state;
    return selectionTokens.size > 1 && selectionTokens.has(taskId)
      ? state
      : null;
  };

  return {
    appliesToSelection: () => multiSelection() !== null,
    applyToSelection: (change: SelectionChange): Promise<void> | null => {
      const state = multiSelection();
      if (!state) return null;
      const submitted = state.selectionTokens;
      return apply([...submitted.keys()], change).then(() =>
        state.removeFromSelection(submitted),
      );
    },
  };
}
