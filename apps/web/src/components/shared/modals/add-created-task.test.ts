import { expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import type Task from "@/types/task";
import { addCreatedTask } from "./add-created-task";

const task = (id: string, status: string, position: number) =>
  ({
    id,
    title: id,
    status,
    position,
    projectId: "p",
    createdAt: "2026-01-01T00:00:00.000Z",
  }) as Task;

const board = () =>
  ({
    id: "p",
    columns: [
      {
        slug: "to-do",
        columnId: "todo",
        tasks: [task("a", "to-do", 0), task("b", "to-do", 1)],
      },
    ],
    plannedTasks: [task("c", "planned", 0)],
    archivedTasks: [],
  }) as unknown as ProjectWithTasks;

// Position 1023 follows a renumbering the cached neighbours do not know yet.
it("puts a new card first even when cached positions are stale", () => {
  const updated = addCreatedTask(
    board(),
    { ...task("new", "to-do", 1023), columnId: "todo" },
    undefined,
    "top",
  );
  expect(updated?.columns[0].tasks.map(({ id }) => id)).toEqual([
    "new",
    "a",
    "b",
  ]);
  expect(updated?.plannedTasks.map(({ id }) => id)).toEqual(["c"]);
});

it("puts a new backlog task first", () => {
  const updated = addCreatedTask(
    board(),
    task("new", "planned", 1023),
    undefined,
    "top",
  );
  expect(updated?.plannedTasks.map(({ id }) => id)).toEqual(["new", "c"]);
});

it("puts a new card last by default", () => {
  const updated = addCreatedTask(board(), {
    ...task("new", "to-do", 2),
    columnId: "todo",
  });
  expect(updated?.columns[0].tasks.map(({ id }) => id)).toEqual([
    "a",
    "b",
    "new",
  ]);
});

it.each(["todo", "planned", "archived"])(
  "ignores a late create response after a %s task has arrived",
  (status) => {
    const board = {
      id: "p",
      columns: [{ slug: "todo", tasks: [] }],
      plannedTasks: [],
      archivedTasks: [],
    } as unknown as ProjectWithTasks;
    const task = {
      id: "a",
      status,
      title: "Current",
      projectId: "p",
      createdAt: "2026-03-01T10:00:00Z",
    };
    const updated = addCreatedTask(board, task);
    expect(updated).toBeDefined();
    expect(
      addCreatedTask(updated, { ...task, title: "Earlier" }),
    ).toBeUndefined();
  },
);
