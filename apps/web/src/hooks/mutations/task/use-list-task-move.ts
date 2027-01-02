import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  canReplayMove,
  captureBoardMove,
} from "@/components/kanban-board/can-replay-move";
import type { moveBoardTask } from "@/components/kanban-board/move-task";
import {
  type BoardMove,
  useBoardMoveQueue,
} from "@/components/kanban-board/use-board-move-queue";
import { markBoardCacheChanged } from "@/lib/board-cache-version";
import { type DropOutcome, getDropOutcome } from "@/lib/get-drop-outcome";
import { MAX_REORDER_TASKS } from "@/lib/task-reorder-limits";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";
import { useReorderTasks } from "./use-reorder-tasks";

function applyMoves(
  move: typeof moveBoardTask,
  project: ProjectWithTasks,
  moves: BoardMove[],
) {
  return moves.reduce(
    (board, queued) =>
      canReplayMove(board, queued)
        ? (move(board, queued.activeId, queued.overId)?.project ?? board)
        : board,
    project,
  );
}

export function useListTaskMove<Shown extends ProjectWithTasks | undefined>({
  projectId,
  project,
  disabled,
  completeProject,
  onKeyboardMove,
  move,
}: {
  projectId: string;
  /** The rows on screen, possibly filtered. */
  project: Shown;
  disabled: boolean;
  completeProject?: ProjectWithTasks;
  move: typeof moveBoardTask;
  onKeyboardMove?: (taskId: string) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { mutate: reorder, isPending: isReordering } = useReorderTasks();
  const isFetching =
    useIsFetching({ queryKey: ["tasks", projectId], exact: true }) > 0;
  const onCancel = () => toast.error(t("tasks:board.reorderFailed"));
  // A move leaves the queue before the cache has told React about it.
  const [sentMove, setSentMove] = useState<{
    base: Shown;
    move: BoardMove;
  } | null>(null);
  const { queueMove, pendingMoves } = useBoardMoveQueue({
    projectId,
    waiting: isReordering || isFetching,
    disabled,
    onMove: (queued, onSettled) => {
      const queryKey = ["tasks", projectId];
      // The store may still contain rows removed by the completed refresh.
      const previousBoard =
        queryClient.getQueryData<ProjectWithTasks>(queryKey) ?? completeProject;
      if (
        previousBoard?.id !== projectId ||
        !canReplayMove(previousBoard, queued)
      ) {
        onSettled(true);
        onCancel();
        return;
      }
      const moved = move(previousBoard, queued.activeId, queued.overId);
      if (!moved || !moved.tasks.length) {
        onSettled();
        return;
      }
      if (moved.tasks.length > MAX_REORDER_TASKS) {
        onSettled(true);
        onCancel();
        return;
      }
      setSentMove({ base: project, move: queued });
      for (const task of moved.tasks)
        markBoardCacheChanged(queryClient, projectId, task.id);
      queryClient.setQueryData(queryKey, moved.project);
      if (queued.expectedGroupId !== undefined)
        onKeyboardMove?.(queued.activeId);
      reorder(
        {
          projectId,
          tasks: moved.tasks,
          expectedTasks: moved.expectedTasks,
          previousBoard,
        },
        {
          onSettled: (_result, error) => {
            if (error) setSentMove(null);
            onSettled(Boolean(error));
          },
        },
      );
    },
    onCancel,
  });

  // A second shortcut must target the next neighbour after the queued move.
  const withPendingMoves = (board: ProjectWithTasks) =>
    applyMoves(move, board, pendingMoves);
  const shownProject = useMemo(() => {
    const moves =
      sentMove && sentMove.base === project
        ? [sentMove.move, ...pendingMoves]
        : pendingMoves;
    if (!project || disabled || !moves.length) return project;
    return applyMoves(move, project, moves) as Shown;
  }, [project, disabled, sentMove, pendingMoves, move]);
  const previewOutcome = (activeId: string, overId: string): DropOutcome => {
    const cached =
      queryClient.getQueryData<ProjectWithTasks>(["tasks", projectId]) ??
      completeProject;
    if (disabled || !cached) return "stays";
    const board = withPendingMoves(cached);
    const moved = move(board, activeId, overId);
    if (!moved?.tasks.length || moved.tasks.length > MAX_REORDER_TASKS)
      return "stays";
    return getDropOutcome(board, moved.project, activeId);
  };

  return {
    /** Returns what the move does to the task's row, now or once it is its turn. */
    moveTask: (
      activeId: string,
      overId: string,
      expectedGroupId?: string,
    ): DropOutcome => {
      const queued = { activeId, overId, expectedGroupId };
      // Read before the move reaches the cache.
      const outcome = previewOutcome(activeId, overId);
      // The backlog uses virtual sections, not workflow columns.
      if (!completeProject) {
        queueMove(queued);
        return outcome;
      }
      const captured = captureBoardMove(
        withPendingMoves(completeProject),
        queued,
      );
      if (!captured) {
        onCancel();
        return "stays";
      }
      queueMove(captured);
      // A waiting move is on screen before it is sent.
      if (expectedGroupId !== undefined && outcome === "reorders")
        onKeyboardMove?.(activeId);
      return outcome;
    },
    /** `project` with the moves that are still waiting already applied. */
    project: shownProject,
    withPendingMoves,
  };
}
