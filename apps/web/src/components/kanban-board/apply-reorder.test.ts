import { describe, expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { applyBoardReorder, rollbackBoardReorder } from "./apply-reorder";

const earlier = "2026-01-01T00:00:00.000Z";

function board() {
  return {
    id: "project",
    columns: [
      {
        id: "todo",
        slug: "todo",
        tasks: [
          { id: "a", status: "todo", position: 0, updatedAt: earlier },
          { id: "b", status: "todo", position: 1, updatedAt: earlier },
        ],
      },
      { id: "doing", slug: "doing", tasks: [] },
    ],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
}

describe("applyBoardReorder last updated time", () => {
  it("keeps the time when tasks are only reordered", () => {
    const updated = applyBoardReorder(board(), [
      { id: "a", position: 1 },
      { id: "b", position: 0 },
    ]);
    expect(updated.columns[0].tasks.map((task) => task.updatedAt)).toEqual([
      earlier,
      earlier,
    ]);
  });

  it("bumps the time when a task changes status", () => {
    const updated = applyBoardReorder(board(), [
      { id: "a", position: 0, status: "doing" },
    ]);
    const moved = updated.columns[1].tasks[0];
    expect(moved.id).toBe("a");
    expect(moved.updatedAt! > earlier).toBe(true);
    expect(updated.columns[0].tasks[0].updatedAt).toBe(earlier);
  });

  it("restores the prior time on rollback", () => {
    const previous = board();
    const changes = [{ id: "a", position: 0, status: "doing" }];
    const current = applyBoardReorder(previous, changes);
    const restored = rollbackBoardReorder(current, previous, changes)!;
    expect(restored.columns[0].tasks[0]).toMatchObject({
      id: "a",
      updatedAt: earlier,
    });
  });
});
