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

  it("keeps the time on an optimistic status change", () => {
    const updated = applyBoardReorder(board(), [
      { id: "a", position: 0, status: "doing" },
    ]);
    expect(updated.columns[1].tasks[0]).toMatchObject({
      id: "a",
      updatedAt: earlier,
    });
  });

  it("applies the server's time from a live update", () => {
    const serverTime = "2026-02-01T00:00:00.000Z";
    const updated = applyBoardReorder(board(), [
      { id: "a", position: 0, status: "doing", updatedAt: serverTime },
    ]);
    expect(updated.columns[1].tasks[0]).toMatchObject({
      id: "a",
      updatedAt: serverTime,
    });
    expect(updated.columns[0].tasks[0].updatedAt).toBe(earlier);
  });

  it("leaves the time alone when a move is rolled back", () => {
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
