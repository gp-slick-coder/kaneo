import { useTranslation } from "react-i18next";
import { useBulkRequestStore } from "@/components/bulk-selection/bulk-request-store";
import type { TaskSelectionStore } from "@/components/project/task-view-keys/task-selection";
import { useBulkOperations } from "@/hooks/mutations/task/use-bulk-operations";
import { useBacklogBulkSelectionStore } from "@/store/bulk-selection";

export type SelectionChange =
  | { field: "status" | "priority" | "userId" | "label"; value: string }
  | { field: "dueDate"; value: string | null };

/**
 * Lets context menu actions reach the whole selection when the clicked task is
 * one of several selected tasks. `applyToSelection` returns null when the change
 * concerns only the clicked task, so the caller updates it on its own.
 * `requestSelectionDelete` likewise returns false in that case.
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
      case "label":
        return operations.bulkAddLabel({ taskIds, labelId: change.value });
    }
  };

  // Archiving, and moving between board and backlog, takes tasks out of the view.
  const leavesView = (change: SelectionChange) =>
    change.field === "status" &&
    (change.value === "archived" ||
      (change.value === "planned") !==
        (selection === useBacklogBulkSelectionStore));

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
    // The bulk bar asks for confirmation, with the number of tasks, and deletes.
    requestSelectionDelete: () => {
      if (!multiSelection()) return false;
      useBulkRequestStore.getState().send("delete", null);
      return true;
    },
    applyToSelection: (change: SelectionChange): Promise<void> | null => {
      const state = multiSelection();
      if (!state) return null;
      const submitted = state.selectionTokens;
      return apply([...submitted.keys()], change).then(() => {
        // Otherwise the tasks stay selected for the next change.
        if (leavesView(change)) state.removeFromSelection(submitted);
      });
    },
  };
}
