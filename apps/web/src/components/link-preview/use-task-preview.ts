import { useQuery } from "@tanstack/react-query";
import getTask from "@/fetchers/task/get-task";
import getTaskByTicketId from "@/fetchers/task/get-task-by-ticket-id";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import useGetProject from "@/hooks/queries/project/use-get-project";
import { getPriorityLabel, getStatusDisplayLabel } from "@/lib/i18n/domain";
import type { TaskLink } from "./parse-task-url";
import {
  type hoverCardQueryOptions,
  nullIfUnavailable,
  previewQueryOptions,
} from "./preview-query-options";

/**
 * `task` is there as soon as it has loaded, `preview` once everything the card
 * shows has. Nothing is filled in for a task that could not be read, and a
 * failed refresh keeps what was read before.
 */
export function useTaskPreview(
  link: TaskLink | null,
  queryOptions:
    | typeof previewQueryOptions
    | typeof hoverCardQueryOptions = previewQueryOptions,
) {
  const query = useQuery({
    // Under ["task", id], so that live updates of the task reach it.
    queryKey: !link
      ? ["task", "", "link-preview"]
      : "taskId" in link
        ? ["task", link.taskId, "link-preview"]
        : ["task-by-ticket-id", link.workspaceSlug, link.ticketId],
    queryFn: () => {
      if (!link) return null;
      return nullIfUnavailable<Awaited<ReturnType<typeof getTask>>>(
        "taskId" in link
          ? getTask(link.taskId)
          : getTaskByTicketId(link.ticketId, link.workspaceSlug),
      );
    },
    enabled: Boolean(link),
    ...queryOptions,
  });
  // No access any more arrives as null data, not as an error.
  const task = query.data ?? null;
  const workspaceId = task?.workspaceId ?? "";
  const project = useGetProject({ id: task?.projectId ?? "", workspaceId });
  const columns = useGetColumns(task?.projectId ?? "");
  const isUnavailable =
    query.data === null || (query.isError && query.data === undefined);

  if (!task || project.isPending || columns.isPending) {
    return { task, preview: null, isUnavailable };
  }

  const slugColumns =
    columns.data?.filter((column) => column.slug === task.status) ?? [];
  const column =
    columns.data?.find((column) => column.id === task.columnId) ??
    (slugColumns.length === 1 ? slugColumns[0] : undefined);

  return {
    task,
    isUnavailable,
    preview: {
      ticketId:
        project.data?.slug && task.number
          ? `${project.data.slug.toUpperCase()}-${task.number}`
          : "",
      title: task.title,
      status: getStatusDisplayLabel(task.status, column?.name),
      priority: getPriorityLabel(task.priority || "no-priority"),
      assignee: task.assigneeName ?? "",
    },
  };
}

export type TaskPreviewDetails = NonNullable<
  ReturnType<typeof useTaskPreview>["preview"]
>;
