import { patchBoardTask } from "@/lib/patch-board-task";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";

export function addCreatedTask(
  board: ProjectWithTasks | undefined,
  task: Partial<Task> &
    Pick<Task, "id" | "title" | "status" | "projectId" | "createdAt">,
  assignee?: { id: string; name: string; image: string | null },
) {
  if (!board || board.id !== task.projectId) return;
  // A refresh or a live update can arrive before the create response.
  const isCreated = (item: Task) => item.id === task.id;
  if (
    board.columns.some((column) => column.tasks.some(isCreated)) ||
    board.plannedTasks.some(isCreated) ||
    board.archivedTasks.some(isCreated)
  )
    return;

  const user = assignee?.id === task.userId ? assignee : undefined;
  const card: Task = {
    ...task,
    number: task.number ?? null,
    description: task.description ?? null,
    priority: task.priority ?? null,
    startDate: task.startDate ?? null,
    dueDate: task.dueDate ?? null,
    position: task.position ?? 0,
    userId: task.userId ?? null,
    assigneeId: task.assigneeId ?? task.userId ?? null,
    assigneeName: task.assigneeName ?? user?.name ?? null,
    assigneeImage: task.assigneeImage ?? user?.image ?? null,
    labels: task.labels ?? [],
    externalLinks: task.externalLinks ?? [],
  };
  const updated = patchBoardTask(board, task.id, card);
  if (!updated) return;
  // The API may have renumbered the column to make room at the top, so the
  // cached positions cannot be trusted to place the card first.
  const cardFirst = (tasks: Task[]) => {
    const created = tasks.find(isCreated);
    return created
      ? [created, ...tasks.filter((item) => !isCreated(item))]
      : tasks;
  };
  return {
    ...updated,
    columns: updated.columns.map((column) => ({
      ...column,
      tasks: cardFirst(column.tasks),
    })),
    plannedTasks: cardFirst(updated.plannedTasks),
    archivedTasks: cardFirst(updated.archivedTasks),
  };
}
