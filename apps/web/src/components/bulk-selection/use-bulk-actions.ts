import type { SelectionTokens } from "@/store/remove-from-selection";
import {
  ArchiveIcon,
  CalendarDaysIcon,
  CircleDotIcon,
  SquareKanbanIcon,
  SquircleDashedIcon,
  TagIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react";
import { createElement, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBulkRequestStore } from "./bulk-request-store";
import { useBulkOperations } from "@/hooks/mutations/task/use-bulk-operations";
import { BulkDeleteError } from "@/hooks/mutations/task/bulk-delete-error";
import useGetLabelsByWorkspace from "@/hooks/queries/label/use-get-labels-by-workspace";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import useGetProjectMembers from "@/hooks/queries/workspace-users/use-get-project-members";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { PriorityGlyph } from "@/components/task-chips/priority-glyph";
import { type ToastIcon, toast } from "@/lib/toast";
import { useCachedProject } from "@/hooks/queries/task/use-cached-project";

export function useBulkActions(
  selectionTokens: SelectionTokens,
  removeFromSelection: (submitted: SelectionTokens) => void,
) {
  const { t } = useTranslation();
  const project = useCachedProject();
  const operations = useBulkOperations();
  const { data: workspace } = useActiveWorkspace();
  const { data: members = [] } = useGetProjectMembers({
    workspaceId: workspace?.id ?? "",
    projectId: project?.id ?? "",
  });
  const { data: workspaceLabels = [] } = useGetLabelsByWorkspace(
    workspace?.id ?? "",
  );
  const { canUpdateTasks, canDeleteTasks, canAssignTasks, canUpdateLabels } =
    useWorkspacePermission();
  const [deleteSelection, setDeleteSelection] =
    useState<SelectionTokens | null>(null);
  const [lastDeleteCount, setLastDeleteCount] = useState(0);

  const labels = useMemo(() => {
    const byName = new Map<string, (typeof workspaceLabels)[number]>();
    // The server rejects adding a name whose deletion is in progress.
    const deletingNames = new Set(
      workspaceLabels
        .filter((label) => label.deletionStartedAt)
        .map((label) => label.name),
    );
    for (const label of workspaceLabels) {
      if (deletingNames.has(label.name)) continue;
      const existing = byName.get(label.name);
      if (!existing || (label.taskId === null && existing.taskId !== null)) {
        byName.set(label.name, label);
      }
    }
    return Array.from(byName.values());
  }, [workspaceLabels]);

  const count = selectionTokens.size;

  // Tasks deselected since the delete prompt opened, such as hidden ones, must
  // not be deleted. A running delete hides its own tasks, so leave that alone.
  const pendingDelete =
    deleteSelection && !operations.isDeleting
      ? new Map(
          [...deleteSelection].filter(
            ([id, token]) => selectionTokens.get(id) === token,
          ),
        )
      : deleteSelection;

  const run = async (
    action: (taskIds: string[]) => Promise<unknown>,
    success: string,
    icon: ToastIcon,
    error: string,
    // Set when the change takes the tasks out of the view.
    deselect = false,
  ) => {
    // A shortcut selects the focused task only to open its picker.
    const { temporaryTaskId } = useBulkRequestStore.getState();
    const temporary =
      count === 1 &&
      temporaryTaskId !== null &&
      selectionTokens.has(temporaryTaskId);
    try {
      const taskIds = Array.from(selectionTokens.keys());
      await action(taskIds);
      toast.success(success, { icon });
      if (deselect || temporary) removeFromSelection(selectionTokens);
    } catch (_error) {
      toast.error(error);
    }
  };

  return {
    count,
    columns: project?.columns ?? [],
    members,
    labels,
    permissions: {
      edit: canUpdateTasks(),
      delete: canDeleteTasks(),
      assign: canAssignTasks(),
      labels: canUpdateLabels(),
    },
    changeStatus: (status: string) =>
      run(
        (taskIds) => operations.bulkChangeStatus({ taskIds, status }),
        t("tasks:bulk.updateSuccess", { count }),
        CircleDotIcon,
        t("tasks:bulk.updateError"),
      ),
    setPriority: (priority: string) =>
      run(
        (taskIds) => operations.bulkPriority({ taskIds, priority }),
        t("tasks:bulk.updateSuccess", { count }),
        ({ className }) =>
          createElement(PriorityGlyph, { priority, className }),
        t("tasks:bulk.updatePriorityError"),
      ),
    assign: (userId: string) =>
      run(
        (taskIds) => operations.bulkAssign({ taskIds, userId }),
        t("tasks:bulk.assignSuccess", { count }),
        UserRoundIcon,
        t("tasks:bulk.assignError"),
      ),
    addLabel: (labelId: string) =>
      run(
        (taskIds) => operations.bulkAddLabel({ taskIds, labelId }),
        t("tasks:bulk.addLabelSuccess", { count }),
        TagIcon,
        t("tasks:bulk.addLabelError"),
      ),
    setDueDate: (date: Date | undefined) =>
      run(
        (taskIds) =>
          operations.bulkDueDate({
            taskIds,
            dueDate: date?.toISOString() ?? null,
          }),
        t("tasks:bulk.updateSuccess", { count }),
        CalendarDaysIcon,
        t("tasks:bulk.updateDueDateError"),
      ),
    moveToBacklog: () =>
      run(
        operations.bulkMoveToBacklog,
        t("tasks:bulk.moveToBacklogSuccess", { count }),
        SquircleDashedIcon,
        t("tasks:bulk.moveToBacklogError"),
        true,
      ),
    moveToBoard: (status: string) =>
      run(
        (taskIds) => operations.bulkMoveToBoard({ taskIds, status }),
        t("tasks:bulk.moveToBoardSuccess", { count }),
        SquareKanbanIcon,
        t("tasks:bulk.moveToBoardError"),
        true,
      ),
    archive: () =>
      run(
        operations.bulkArchive,
        t("tasks:bulk.archiveSuccess", { count }),
        ArchiveIcon,
        t("tasks:bulk.archiveError"),
        true,
      ),
    deleteConfirm: {
      open: Boolean(pendingDelete?.size),
      count: pendingDelete?.size || lastDeleteCount,
      pending: operations.isDeleting,
      request: () => {
        if (pendingDelete?.size || count === 0) return;
        setDeleteSelection(selectionTokens);
        setLastDeleteCount(count);
      },
      onOpenChange: (open: boolean) => {
        if (open) return;
        if (pendingDelete?.size) setLastDeleteCount(pendingDelete.size);
        setDeleteSelection(null);
      },
      confirm: async () => {
        if (!pendingDelete?.size || operations.isDeleting) return;
        // Keep what was confirmed while the delete runs.
        setDeleteSelection(pendingDelete);
        setLastDeleteCount(pendingDelete.size);
        try {
          await operations.bulkDelete(Array.from(pendingDelete.keys()));
          toast.success(
            t("tasks:bulk.deleteSuccess", { count: pendingDelete.size }),
            { icon: Trash2Icon },
          );
          setDeleteSelection(null);
          removeFromSelection(pendingDelete);
        } catch (error) {
          if (error instanceof BulkDeleteError && error.deleted.length) {
            const remaining = new Map(pendingDelete);
            const removed = new Map<string, symbol>();
            for (const { id } of error.deleted) {
              const token = remaining.get(id);
              if (token) removed.set(id, token);
              remaining.delete(id);
            }
            removeFromSelection(removed);
            setDeleteSelection((current) =>
              current === pendingDelete ? remaining : current,
            );
          }
          toast.error(t("tasks:bulk.deleteError"));
        }
      },
    },
  };
}

export type BulkActions = ReturnType<typeof useBulkActions>;
