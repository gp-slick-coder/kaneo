import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { TaskLabelsContextMenu } from "./task-labels-context-menu";

const toastError = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/lib/toast", () => ({
  toast: { error: (message: string) => toastError(message) },
}));
vi.mock("@/hooks/queries/label/use-get-labels-by-workspace", () => ({
  default: () => ({
    data: [
      { id: "bug", name: "Bug", color: "red", taskId: null },
      { id: "other", name: "Other", color: "red", taskId: "task-2" },
    ],
    isLoading: false,
    isError: false,
  }),
}));

async function openSubmenu(applyToSelection: () => Promise<void>) {
  render(
    <ContextMenu>
      <ContextMenuTrigger>Task</ContextMenuTrigger>
      <ContextMenuContent>
        <TaskLabelsContextMenu
          taskId="task-1"
          workspaceId="workspace-1"
          applyToSelection={applyToSelection}
          appliesToSelection={() => true}
        />
      </ContextMenuContent>
    </ContextMenu>,
  );
  fireEvent.contextMenu(screen.getByText("Task"));
  const trigger = await screen.findByRole("menuitem", {
    name: "tasks:bulk.addLabel",
  });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "ArrowRight" });
  return screen.findByRole("menuitem", { name: "Bug" });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TaskLabelsContextMenu with several selected tasks", () => {
  it("adds the picked label to the selection", async () => {
    const applyToSelection = vi.fn(() => Promise.resolve());

    const option = await openSubmenu(applyToSelection);
    expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
    expect(screen.queryByText("Other")).toBeNull();
    fireEvent.click(option);

    expect(applyToSelection).toHaveBeenCalledExactlyOnceWith({
      field: "label",
      value: "bug",
    });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("reports a failed change", async () => {
    const option = await openSubmenu(() =>
      Promise.reject(new Error("Could not save")),
    );
    fireEvent.click(option);

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Could not save"),
    );
  });
});
