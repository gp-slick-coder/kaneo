import { useEffect, useRef } from "react";
import type { ProjectTaskView } from "@/components/project/toolbar/use-project-task-view";
import useBulkSelectionStore, {
  useBacklogBulkSelectionStore,
} from "@/store/bulk-selection";

/**
 * Deselects tasks that a change pushed out of the active filter, so that the
 * next action cannot reach tasks the user no longer sees. Changing the filter
 * or the search keeps the selection.
 */
export function useReleaseHiddenTasks(
  scope: "board" | "backlog",
  projectId: string,
  { search, filters }: ProjectTaskView,
) {
  // Nested subtask rows stay on screen when subtasks have no rows of their own.
  const source = filters.subtaskSource;
  // Custom field filters only apply once their values have loaded.
  const criteria = JSON.stringify([
    projectId,
    search,
    filters.filters,
    filters.customFieldValues.hasData,
  ]);
  const previous = useRef({ criteria, shown: new Set<string>() });

  useEffect(() => {
    if (!source) return;
    const tasks =
      scope === "backlog"
        ? [...source.plannedTasks, ...source.archivedTasks]
        : source.columns.flatMap((column) => column.tasks);
    const shown = new Set(tasks.map((task) => task.id));
    const before = previous.current;
    previous.current = { criteria, shown };
    if (before.criteria !== criteria) return;

    const store =
      scope === "backlog"
        ? useBacklogBulkSelectionStore
        : useBulkSelectionStore;
    const { selectionTokens, removeFromSelection } = store.getState();
    const hidden = [...selectionTokens].filter(
      ([id]) => before.shown.has(id) && !shown.has(id),
    );
    if (hidden.length > 0) removeFromSelection(new Map(hidden));
  }, [scope, source, criteria]);
}
