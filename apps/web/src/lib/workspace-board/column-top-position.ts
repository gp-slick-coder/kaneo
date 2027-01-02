import type Task from "@/types/task";

// The API spaces a column it starts like this.
const FIRST_POSITION = 1024;

/**
 * Where the server puts a task whose status changes: above the tasks of its
 * project already in that column. Below zero stands for "on top" until the
 * board reloads with the renumbered column.
 */
export function columnTopPosition(tasks: Task[], projectId: string) {
  const positions = tasks.flatMap((task) =>
    task.projectId === projectId && task.position != null
      ? [task.position]
      : [],
  );
  return positions.length ? Math.min(...positions) - 1 : FIRST_POSITION;
}
