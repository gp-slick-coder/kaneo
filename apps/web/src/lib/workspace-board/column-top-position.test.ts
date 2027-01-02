import { expect, it } from "vite-plus/test";
import type Task from "@/types/task";
import { columnTopPosition } from "./column-top-position";

const task = (projectId: string, position: number | null) =>
  ({ projectId, position }) as Task;

it("goes above the tasks of the same project only", () => {
  expect(
    columnTopPosition(
      [task("p", 7), task("p", 3), task("p", null), task("q", 1)],
      "p",
    ),
  ).toBe(2);
  expect(columnTopPosition([task("p", 0)], "p")).toBe(-1);
  expect(columnTopPosition([task("q", 1)], "p")).toBe(1024);
});
