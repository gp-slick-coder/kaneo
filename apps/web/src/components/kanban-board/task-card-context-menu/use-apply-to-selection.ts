import type { TaskSelectionStore } from "@/components/project/task-view-keys/task-selection";
import { useBulkOperations } from "@/hooks/mutations/task/use-bulk-operations";

export type SelectionChange =
  | { field: "status" | "priority" | "userId"; value: string }
  | { field: "dueDate"; value: string | null };

/**
 * Applies a context menu change to the whole selection when the clicked task is
 * one of several selected tasks. Returns null when the change concerns only the
 * clicked task, so the caller updates it on its own.
 */
export function useApplyToSelection(
  taskId: string,
  selection?: TaskSelectionStore,
) {
  const operations = useBulkOperations();

  const apply = (taskIds: string[], change: SelectionChange) => {
    switch (change.field) {
      case "status":
        return operations.bulkChangeStatus({ taskIds, status: change.value });
      case "priority":
        return operations.bulkPriority({ taskIds, priority: change.value });
      case "userId":
        return operations.bulkAssign({ taskIds, userId: change.value });
      case "dueDate":
        return operations.bulkDueDate({ taskIds, dueDate: change.value });
    }
  };

  return (change: SelectionChange): Promise<void> | null => {
    // Read on click, so that rows do not re-render with every selection change.
    const state = selection?.getState();
    if (!state) return null;
    const submitted = state.selectionTokens;
    if (submitted.size < 2 || !submitted.has(taskId)) return null;
    return apply([...submitted.keys()], change).then(() =>
      state.removeFromSelection(submitted),
    );
  };
}
