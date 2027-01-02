import type { QueryClient } from "@tanstack/react-query";
import type Task from "@/types/task";
import { updateActiveWorkspaceBoards } from "./update-active-workspace-boards";

/**
 * The server renumbers a column without room at the top. Workspace boards get
 * no live updates, so reload one whose cached positions would put the task that
 * just entered the column below others.
 */
export function reloadRenumberedWorkspaceBoards(
  queryClient: QueryClient,
  moved: Pick<Task, "id" | "projectId" | "status"> & {
    position: number | null;
  },
) {
  const { id, projectId, status, position } = moved;
  if (position === null) return;
  updateActiveWorkspaceBoards(queryClient, (board) => {
    const stale = board.columns.some((column) =>
      column.tasks.some(
        (task) =>
          task.id !== id &&
          task.projectId === projectId &&
          task.status === status &&
          task.position != null &&
          task.position < position,
      ),
    );
    return stale ? null : board;
  });
}
