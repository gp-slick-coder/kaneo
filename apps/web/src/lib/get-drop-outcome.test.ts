import { expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { getDropOutcome } from "./get-drop-outcome";

const board = (todo: string[], done: string[], archived: string[] = []) =>
  ({
    columns: [todo, done].map((ids) => ({ tasks: ids.map((id) => ({ id })) })),
    plannedTasks: [],
    archivedTasks: archived.map((id) => ({ id })),
  }) as unknown as ProjectWithTasks;

it("tells whether the row stays, moves within its section or leaves it", () => {
  const before = board(["a", "b"], []);
  expect(getDropOutcome(before, board(["a", "b"], []), "a")).toBe("stays");
  expect(getDropOutcome(before, board(["b", "a"], []), "a")).toBe("reorders");
  expect(getDropOutcome(before, board(["b"], ["a"]), "a")).toBe("leaves");
  expect(getDropOutcome(before, board(["b"], [], ["a"]), "a")).toBe("leaves");
});
