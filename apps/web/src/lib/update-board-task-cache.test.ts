import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vite-plus/test";
import type { ProjectWithTasks } from "@/types/project";
import { updateBoardTaskCache } from "./update-board-task-cache";

const earlier = "2026-01-01T00:00:00.000Z";

describe("updateBoardTaskCache", () => {
  function seed() {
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
    const task = () =>
      queryClient.getQueryData<ProjectWithTasks>(["tasks", "project"])!
        .columns[0].tasks[0];
    return { queryClient, task };
  }

  it("applies the server's last updated time with an edit", () => {
    const { queryClient, task } = seed();
    const serverTime = "2026-02-01T00:00:00.000Z";
    updateBoardTaskCache(queryClient, "project", "a", {
      title: "New",
      updatedAt: serverTime,
    });
    expect(task()).toMatchObject({ title: "New", updatedAt: serverTime });
  });

  it("does not change the last updated time on its own", () => {
    const { queryClient, task } = seed();
    updateBoardTaskCache(queryClient, "project", "a", { title: "New" });
    expect(task()).toMatchObject({ title: "New", updatedAt: earlier });
  });
});
