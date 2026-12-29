import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type Task from "@/types/task";
import { DueDateSubmenu } from "./due-date-submenu";

const updateDueDate = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/hooks/mutations/task/use-update-task-due-date", () => ({
  useUpdateTaskDueDate: () => ({ mutateAsync: updateDueDate }),
}));

const task = { id: "task-1", dueDate: null, startDate: null } as Task;

async function openSubmenu({
  applyToSelection = vi.fn(() => null),
  appliesToSelection,
}: {
  applyToSelection?: () => Promise<void> | null;
  appliesToSelection: () => boolean;
}) {
  render(
    <ContextMenu>
      <ContextMenuTrigger>row</ContextMenuTrigger>
      <ContextMenuContent>
        <DueDateSubmenu
          task={task}
          applyToSelection={applyToSelection}
          appliesToSelection={appliesToSelection}
        />
      </ContextMenuContent>
    </ContextMenu>,
  );
  fireEvent.contextMenu(screen.getByText("row"));
  return async () => {
    fireEvent.click(await screen.findByText("tasks:dueDate.label"));
    await screen.findByText("tasks:datePicker.pickDate");
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DueDateSubmenu", () => {
  it("clears the selection's dates from a task without a date", async () => {
    let multiSelected = false;
    const applyToSelection = vi.fn(() => Promise.resolve());
    const open = await openSubmenu({
      applyToSelection,
      appliesToSelection: () => multiSelected,
    });
    // Selected after the row rendered: the submenu has to ask when it opens.
    multiSelected = true;
    await open();

    fireEvent.click(screen.getByText("tasks:dueDate.clear"));

    expect(applyToSelection).toHaveBeenCalledExactlyOnceWith({
      field: "dueDate",
      value: null,
    });
    expect(updateDueDate).not.toHaveBeenCalled();
  });

  it("offers no clearing for a single task without a date", async () => {
    const open = await openSubmenu({ appliesToSelection: () => false });
    await open();

    expect(screen.queryByText("tasks:dueDate.clear")).toBeNull();
  });
});
