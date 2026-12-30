import type { ProjectWithTasks } from "@/types/project";

/** What a drop does to the row of the dragged task, as far as the list shows. */
export type DropOutcome = "stays" | "reorders" | "leaves";

const findPlace = (board: ProjectWithTasks, taskId: string) => {
  const sections = [
    ...board.columns.map((column) => column.tasks),
    board.plannedTasks ?? [],
    board.archivedTasks ?? [],
  ];
  const section = sections.findIndex((tasks) =>
    tasks.some((task) => task.id === taskId),
  );
  return {
    section,
    index: sections[section]?.findIndex((task) => task.id === taskId),
  };
};

export function getDropOutcome(
  before: ProjectWithTasks,
  after: ProjectWithTasks,
  taskId: string,
): DropOutcome {
  const from = findPlace(before, taskId);
  const to = findPlace(after, taskId);
  if (from.section !== to.section) return "leaves";
  // A move to the same place may still renumber positions.
  return from.index === to.index ? "stays" : "reorders";
}
