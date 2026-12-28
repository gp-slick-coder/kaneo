import { describe, expect, it } from "vite-plus/test";
import type Task from "@/types/task";
import { sortTasks } from "./sort-tasks";

const task = (id: string, updatedAt?: string) =>
  ({ id, updatedAt }) as unknown as Task;

describe("sortTasks by last updated", () => {
  const tasks = [
    task("old", "2026-01-01T00:00:00Z"),
    task("none"),
    task("new", "2026-03-01T00:00:00Z"),
  ];

  it("puts the most recently updated first when descending", () => {
    expect(
      sortTasks(tasks, { field: "updatedAt", direction: "desc" }).map(
        (item) => item.id,
      ),
    ).toEqual(["new", "old", "none"]);
  });

  it("keeps tasks without a time last when ascending", () => {
    expect(
      sortTasks(tasks, { field: "updatedAt", direction: "asc" }).map(
        (item) => item.id,
      ),
    ).toEqual(["old", "new", "none"]);
  });
});

it("orders selected days before comparing their timestamp order", () => {
  const monday = {
    dueDate: "2026-10-18T10:00:00.000Z",
    dueDateTimeZone: "Pacific/Kiritimati",
  } as Task;
  const sunday = {
    dueDate: "2026-10-18T11:00:00.000Z",
    dueDateTimeZone: "Pacific/Pago_Pago",
  } as Task;
  expect(
    sortTasks([monday, sunday], { field: "dueDate", direction: "asc" }),
  ).toEqual([sunday, monday]);
});
