import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { Button } from "@/components/ui/button";
import type Task from "@/types/task";
import TaskStatusPopover from "./task-status-popover";

const useGetColumns = vi.fn();
const updateTaskStatus = vi.fn();

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  updateTaskStatus.mockReset();
});

vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: (projectId: string) => useGetColumns(projectId),
}));

vi.mock("@/hooks/mutations/task/use-update-task-status", () => ({
  useUpdateTaskStatus: () => ({ mutateAsync: updateTaskStatus }),
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: () => true }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const task: Task = {
  id: "task-1",
  title: "Directly loaded task",
  number: 1,
  description: null,
  status: "to-do",
  priority: null,
  startDate: null,
  dueDate: null,
  position: 1,
  createdAt: "2026-07-17T00:00:00.000Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  projectId: "project-1",
};

const column = (slug: string, name: string) => ({
  id: slug,
  slug,
  name,
  icon: null,
  isFinal: false,
});

function openMenu(target: Task) {
  render(
    <TaskStatusPopover task={target}>
      <Button>Status</Button>
    </TaskStatusPopover>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
}

describe("TaskStatusPopover", () => {
  it("loads status options for the task project without relying on board state", async () => {
    useGetColumns.mockReturnValue({
      data: [
        {
          id: "column-1",
          slug: "to-do",
          name: "Ready",
          icon: null,
          isFinal: false,
        },
      ],
      isLoading: false,
      isError: false,
    });

    render(
      <TaskStatusPopover task={task}>
        <Button>Status</Button>
      </TaskStatusPopover>,
    );

    expect(useGetColumns).toHaveBeenCalledWith("project-1");
    expect(screen.queryByRole("option", { name: /Ready/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Status" }));

    expect(await screen.findByRole("option", { name: /Ready/ })).toBeVisible();
  });

  it("moves a task back to planned", async () => {
    useGetColumns.mockReturnValue({ data: [column("to-do", "Ready")] });
    openMenu(task);

    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent("Ready");
    expect(options[1]).toHaveTextContent("tasks:status.planned");
    expect(options[1]).not.toHaveAttribute("aria-current");

    fireEvent.click(options[1]);
    expect(updateTaskStatus).toHaveBeenCalledWith({
      ...task,
      status: "planned",
    });
  });

  it("marks planned as current and offers the way back to a column", async () => {
    useGetColumns.mockReturnValue({ data: [column("to-do", "Ready")] });
    const planned = { ...task, status: "planned" };
    openMenu(planned);

    expect(
      await screen.findByRole("option", { name: /status\.planned/ }),
    ).toHaveAttribute("aria-current", "true");

    fireEvent.click(screen.getByRole("option", { name: /Ready/ }));
    expect(updateTaskStatus).toHaveBeenCalledWith({
      ...planned,
      status: "to-do",
    });
  });

  it("does not repeat planned when a legacy column uses its slug", async () => {
    useGetColumns.mockReturnValue({ data: [column("planned", "Someday")] });
    openMenu(task);

    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("Someday");
  });

  it("replaces the loading state with an error if the status query fails", async () => {
    useGetColumns.mockReturnValue({ isLoading: true, isError: false });
    const picker = () => (
      <TaskStatusPopover task={task}>
        <Button>Status</Button>
      </TaskStatusPopover>
    );
    const { rerender } = render(picker());
    fireEvent.click(screen.getByRole("button", { name: "Status" }));
    expect(await screen.findByText("common:empty.loading")).toBeVisible();
    expect(screen.queryByRole("option")).toBeNull();

    useGetColumns.mockReturnValue({ isLoading: false, isError: true });
    rerender(picker());
    expect(await screen.findByText("common:error.title")).toBeVisible();
    expect(screen.queryByRole("option")).toBeNull();
    expect(screen.queryByText("common:empty.loading")).toBeNull();
  });
});
