import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { Button } from "@/components/ui/button";
import type Task from "@/types/task";
import SubtaskStatusPopover from "./subtask-status-popover";

const useGetColumns = vi.fn();
const updateTaskStatus = vi.fn();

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

afterEach(() => {
  cleanup();
  updateTaskStatus.mockReset();
});

const task = { id: "task-1", projectId: "project-1", status: "to-do" } as Task;

function openMenu() {
  render(
    <SubtaskStatusPopover tasks={[task]} projectId="project-1">
      <Button>Status</Button>
    </SubtaskStatusPopover>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
}

it("moves a linked task back to planned", async () => {
  useGetColumns.mockReturnValue({
    data: [{ slug: "to-do", name: "Ready", icon: null, isFinal: false }],
  });
  openMenu();

  const options = await screen.findAllByRole("option");
  expect(options).toHaveLength(2);
  expect(options[1]).toHaveTextContent("tasks:status.planned");

  fireEvent.click(options[1]);
  expect(updateTaskStatus).toHaveBeenCalledWith({ ...task, status: "planned" });
});

it("offers no status before the columns are known", async () => {
  useGetColumns.mockReturnValue({ data: undefined });
  openMenu();

  expect(await screen.findByRole("combobox")).toBeVisible();
  expect(screen.queryByRole("option")).toBeNull();
});
