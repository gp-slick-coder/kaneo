import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { updateBoardTaskCache } from "./update-board-task-cache";

const earlier = "2026-01-01T00:00:00.000Z";

describe("updateBoardTaskCache", () => {
  it("marks an edited task as just updated", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData<ProjectWithTasks>(["tasks", "project"], {
      id: "project",
      columns: [
        {
          id: "todo",
          slug: "todo",
          tasks: [
            {
              id: "a",
              status: "todo",
              title: "Old",
              projectId: "project",
              updatedAt: earlier,
            },
          ],
        },
      ],
      plannedTasks: [],
      archivedTasks: [],
    } as unknown as ProjectWithTasks);

    updateBoardTaskCache(queryClient, "project", "a", { title: "New" });

    const task = queryClient.getQueryData<ProjectWithTasks>([
      "tasks",
      "project",
    ])!.columns[0].tasks[0];
    expect(task.title).toBe("New");
    expect(task.updatedAt! > earlier).toBe(true);
  });
});
