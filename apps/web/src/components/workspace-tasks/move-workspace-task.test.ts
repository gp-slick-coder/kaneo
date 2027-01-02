import { expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { moveWorkspaceTask } from "./move-workspace-task";

const board = {
  columns: [
    { id: "to-do", slug: "to-do", tasks: [{ id: "a", status: "to-do" }] },
    { id: "done", slug: "done", tasks: [] },
  ],
} as unknown as ProjectWithTasks;

it("returns the same board for unknown targets or no-op drops", () => {
  expect(moveWorkspaceTask(board, "a", "nope")).toBe(board);
  expect(moveWorkspaceTask(board, "zzz", "done")).toBe(board);
  expect(moveWorkspaceTask(board, "a", "to-do")).toBe(board);
});

it("puts the moved card above its project's cards in the new column", () => {
  const filled = {
    columns: [
      {
        id: "to-do",
        slug: "to-do",
        tasks: [{ id: "a", projectId: "p", status: "to-do", position: 9 }],
      },
      {
        id: "done",
        slug: "done",
        tasks: [
          { id: "b", projectId: "p", status: "done", position: 3 },
          { id: "c", projectId: "p", status: "done", position: 5 },
        ],
      },
    ],
  } as unknown as ProjectWithTasks;

  const done = moveWorkspaceTask(filled, "a", "done").columns[1].tasks;

  expect(done.map((task) => task.id)).toEqual(["a", "b", "c"]);
});
