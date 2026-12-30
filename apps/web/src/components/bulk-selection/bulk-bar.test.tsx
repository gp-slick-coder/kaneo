import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BulkDeleteError } from "@/hooks/mutations/task/bulk-delete-error";
import useBulkSelectionStore from "@/store/bulk-selection";
import { BulkBar } from "./bulk-bar";
import { useBulkActions } from "./use-bulk-actions";
import { useBulkRequestStore } from "./bulk-request-store";

const {
  bulkArchive,
  bulkDelete,
  bulkPriority,
  bulkMoveToBacklog,
  canEdit,
  success,
  labels,
} = vi.hoisted(() => ({
  labels: vi.fn((): { data?: unknown[] } => ({})),
  bulkArchive: vi.fn(),
  bulkDelete: vi.fn().mockResolvedValue(undefined),
  bulkPriority: vi.fn().mockResolvedValue(undefined),
  bulkMoveToBacklog: vi.fn().mockResolvedValue(undefined),
  canEdit: vi.fn(() => false),
  success: vi.fn(),
}));

vi.mock("react-i18next", async () => ({
  ...(await vi.importActual<typeof import("react-i18next")>("react-i18next")),
  useTranslation: () => ({
    t: (key: string, options?: { count: number }) =>
      options ? `${key} ${options.count}` : key,
  }),
}));

vi.mock("@/hooks/mutations/task/use-bulk-operations", () => ({
  useBulkOperations: () => ({
    bulkArchive,
    bulkDelete,
    bulkPriority,
    bulkMoveToBacklog,
    isDeleting: false,
  }),
}));

vi.mock("@/hooks/queries/task/use-cached-project", () => ({
  useCachedProject: () => undefined,
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({}),
}));

vi.mock("@/hooks/queries/workspace-users/use-get-project-members", () => ({
  default: () => ({}),
}));

vi.mock("@/hooks/queries/label/use-get-labels-by-workspace", () => ({
  default: labels,
}));

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canUpdateTasks: canEdit,
    canDeleteTasks: () => true,
    canAssignTasks: canEdit,
    canUpdateLabels: canEdit,
  }),
}));

vi.mock("@/lib/toast", () => ({ toast: { success, error: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  canEdit.mockReset();
  labels.mockReset();
  useBulkSelectionStore.setState(useBulkSelectionStore.getInitialState());
  useBulkRequestStore.setState(useBulkRequestStore.getInitialState());
});

function BoardBulkBar() {
  const { selectionTokens, clearSelection, removeFromSelection, selectAll } =
    useBulkSelectionStore();
  return (
    <BulkBar
      variant="board"
      selectionTokens={selectionTokens}
      clearSelection={clearSelection}
      removeFromSelection={removeFromSelection}
      selectAll={selectAll}
      getFocusedTaskId={() => null}
    />
  );
}

it("keeps actions and keyboard pickers available for large selections", async () => {
  canEdit.mockReturnValue(true);
  useBulkSelectionStore
    .getState()
    .selectTasks(Array.from({ length: 10_000 }, (_, i) => `task-${i}`));
  render(<BoardBulkBar />, { wrapper: TooltipProvider });
  const toolbar = screen.getByRole("toolbar");
  expect(within(toolbar).getByText("10000")).toBeInTheDocument();
  expect(
    within(toolbar).getByRole("button", { name: "tasks:bulk.moveToBacklog" }),
  ).toBeVisible();

  act(() => useBulkRequestStore.getState().send("status", null));
  const search = await screen.findByPlaceholderText(
    "tasks:bulk.statusPlaceholder",
  );
  expect(useBulkRequestStore.getState().request).toBeNull();
  expect(
    screen.queryByPlaceholderText("tasks:bulk.priorityPlaceholder"),
  ).toBeNull();
  fireEvent.keyDown(search, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(search).not.toBeInTheDocument());
  expect(useBulkSelectionStore.getState().selectedTaskIds.size).toBe(10_000);
});

it("releases a temporary selection when Escape closes its picker", async () => {
  canEdit.mockReturnValue(true);
  render(<BoardBulkBar />, { wrapper: TooltipProvider });
  expect(screen.queryByRole("toolbar")).toBeNull();
  act(() => useBulkSelectionStore.getState().selectTask("a"));
  const toolbar = screen.getByRole("toolbar");
  act(() => useBulkRequestStore.getState().send("status", "a"));
  const search = await screen.findByPlaceholderText(
    "tasks:bulk.statusPlaceholder",
  );
  fireEvent.keyDown(search, { key: "Escape", code: "Escape" });

  await waitFor(() => expect(search).not.toBeInTheDocument());
  expect(useBulkRequestStore.getState().temporaryTaskId).toBeNull();
  expect(useBulkSelectionStore.getState().selectedTaskIds.size).toBe(0);
  expect(toolbar.closest("[inert]")).not.toBeNull();
  expect(within(toolbar).getByText("1")).toBeInTheDocument();
});

async function pickPriority() {
  const search = await screen.findByPlaceholderText(
    "tasks:bulk.priorityPlaceholder",
  );
  fireEvent.keyDown(search, { key: "Enter", code: "Enter" });
  await waitFor(() => expect(success).toHaveBeenCalledOnce());
}

it("keeps the selection after changing the tasks", async () => {
  canEdit.mockReturnValue(true);
  useBulkSelectionStore.getState().selectTasks(["a", "b"]);
  render(<BoardBulkBar />, { wrapper: TooltipProvider });

  act(() => useBulkRequestStore.getState().send("priority", null));
  await pickPriority();

  expect(bulkPriority).toHaveBeenCalledOnce();
  expect(useBulkSelectionStore.getState().selectedTaskIds).toEqual(
    new Set(["a", "b"]),
  );
});

it("releases a temporary selection once its change is made", async () => {
  canEdit.mockReturnValue(true);
  useBulkSelectionStore.getState().selectTask("a");
  render(<BoardBulkBar />, { wrapper: TooltipProvider });

  act(() => useBulkRequestStore.getState().send("priority", "a"));
  await pickPriority();

  expect(useBulkSelectionStore.getState().selectedTaskIds.size).toBe(0);
  expect(useBulkRequestStore.getState().temporaryTaskId).toBeNull();
});

it("clears the selection after moving the tasks off the board", async () => {
  canEdit.mockReturnValue(true);
  useBulkSelectionStore.getState().selectTasks(["a", "b"]);
  render(<BoardBulkBar />, { wrapper: TooltipProvider });

  fireEvent.click(
    screen.getByRole("button", { name: "tasks:bulk.moveToBacklog" }),
  );

  await waitFor(() =>
    expect(useBulkSelectionStore.getState().selectedTaskIds.size).toBe(0),
  );
});

it("keeps new selections while an archive is refreshing the board", async () => {
  canEdit.mockReturnValue(true);
  let finishRefresh!: () => void;
  bulkArchive.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finishRefresh = resolve;
    }),
  );
  const { selectTasks, selectTask, deselectTask } =
    useBulkSelectionStore.getState();
  selectTasks(["task-1", "again"]);
  render(<BoardBulkBar />, { wrapper: TooltipProvider });
  fireEvent.click(
    screen.getByRole("button", { name: "tasks:bulk.moreActions" }),
  );
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "tasks:bulk.archive" }),
  );
  expect(bulkArchive).toHaveBeenCalledExactlyOnceWith(["task-1", "again"]);

  act(() => {
    deselectTask("again");
    selectTask("again");
    selectTask("task-2");
  });
  await act(async () => finishRefresh());

  expect(useBulkSelectionStore.getState()).toMatchObject({
    selectedTaskIds: new Set(["again", "task-2"]),
    selectionAnchorId: "task-2",
    isSelectMode: true,
  });
});

it("deletes only the tasks confirmed before selecting all with the keyboard", async () => {
  const { selectTask, setAvailableTasks } = useBulkSelectionStore.getState();
  setAvailableTasks(["task-1", "task-2", "task-3"]);
  selectTask("task-1");
  render(<BoardBulkBar />, { wrapper: TooltipProvider });

  act(() => useBulkRequestStore.getState().send("delete", null));
  const dialog = await screen.findByRole("alertdialog", {
    name: "tasks:bulk.deleteConfirmTitle 1",
  });
  const confirm = within(dialog).getByRole("button", {
    name: "common:actions.delete",
  });
  expect(bulkDelete).not.toHaveBeenCalled();

  fireEvent.keyDown(confirm, { key: "a", ctrlKey: true });
  expect(useBulkSelectionStore.getState().selectedTaskIds.size).toBe(3);
  expect(dialog).toHaveAccessibleName("tasks:bulk.deleteConfirmTitle 1");

  fireEvent.click(confirm);
  await waitFor(() => {
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith(["task-1"]);
    expect(success).toHaveBeenCalledWith("tasks:bulk.deleteSuccess 1", {
      icon: expect.anything(),
    });
    expect(useBulkSelectionStore.getState().selectedTaskIds).toEqual(
      new Set(["task-2", "task-3"]),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

it("retries only the failed part of the confirmed delete selection", async () => {
  const { selectTasks, selectTask } = useBulkSelectionStore.getState();
  selectTasks(["a", "b"]);
  const { result } = renderHook(() => {
    const { selectionTokens, removeFromSelection } = useBulkSelectionStore();
    return useBulkActions(selectionTokens, removeFromSelection);
  });
  bulkDelete.mockRejectedValueOnce(
    new BulkDeleteError([{ id: "a", projectId: "p" }], new Error("failed")),
  );
  act(() => result.current.deleteConfirm.request());
  act(() => selectTask("c"));
  await act(() => result.current.deleteConfirm.confirm());
  expect(success).not.toHaveBeenCalled();
  expect(result.current.deleteConfirm.count).toBe(1);
  expect(useBulkSelectionStore.getState().selectedTaskIds).toEqual(
    new Set(["b", "c"]),
  );
  await act(() => result.current.deleteConfirm.confirm());
  expect(bulkDelete).toHaveBeenLastCalledWith(["b"]);
  expect(useBulkSelectionStore.getState().selectedTaskIds).toEqual(
    new Set(["c"]),
  );
});

it("keeps a task selected again while delete is pending", async () => {
  const { selectTask, deselectTask, selectTasks } =
    useBulkSelectionStore.getState();
  selectTasks(["a", "b"]);
  const { result } = renderHook(() => {
    const { selectionTokens, removeFromSelection } = useBulkSelectionStore();
    return useBulkActions(selectionTokens, removeFromSelection);
  });
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  bulkDelete.mockReturnValueOnce(pending);
  act(() => result.current.deleteConfirm.request());
  act(() => void result.current.deleteConfirm.confirm());

  act(() => {
    deselectTask("a");
    selectTask("a");
  });
  await act(async () => finish());

  expect(success).toHaveBeenCalledOnce();
  expect(useBulkSelectionStore.getState()).toMatchObject({
    selectedTaskIds: new Set(["a"]),
    selectionAnchorId: "a",
    isSelectMode: true,
  });
});

it("leaves out labels whose deletion is in progress", () => {
  const data = [
    { id: "copy", name: "Bug", taskId: "task-1" },
    {
      id: "root",
      name: "Bug",
      taskId: null,
      deletionStartedAt: "2026-09-19T12:00:00Z",
    },
    { id: "ready", name: "Ready", taskId: null },
  ];
  labels.mockReturnValue({ data });
  const { result } = renderHook(() => useBulkActions(new Map(), vi.fn()));

  expect(result.current.labels.map((label) => label.id)).toEqual(["ready"]);
});

it("leaves tasks hidden after the delete prompt opened out of the delete", async () => {
  const { selectTasks, setAvailableTasks } = useBulkSelectionStore.getState();
  setAvailableTasks(["task-1", "task-2"]);
  selectTasks(["task-1", "task-2"]);
  render(<BoardBulkBar />, { wrapper: TooltipProvider });
  act(() => useBulkRequestStore.getState().send("delete", null));
  const dialog = await screen.findByRole("alertdialog", {
    name: "tasks:bulk.deleteConfirmTitle 2",
  });

  act(() => setAvailableTasks(["task-2"]));
  expect(dialog).toHaveAccessibleName("tasks:bulk.deleteConfirmTitle 1");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "common:actions.delete" }),
  );

  await waitFor(() =>
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith(["task-2"]),
  );
});

it("closes the delete prompt once all its tasks are hidden", async () => {
  const { selectTask, setAvailableTasks } = useBulkSelectionStore.getState();
  setAvailableTasks(["task-1"]);
  selectTask("task-1");
  render(<BoardBulkBar />, { wrapper: TooltipProvider });
  act(() => useBulkRequestStore.getState().send("delete", null));
  await screen.findByRole("alertdialog");

  act(() => setAvailableTasks([]));

  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(bulkDelete).not.toHaveBeenCalled();

  // Selecting it again does not revive the old prompt, but a new one opens.
  act(() => {
    setAvailableTasks(["task-1"]);
    selectTask("task-1");
  });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  act(() => useBulkRequestStore.getState().send("delete", null));
  expect(
    await screen.findByRole("alertdialog", {
      name: "tasks:bulk.deleteConfirmTitle 1",
    }),
  ).toBeInTheDocument();
});
