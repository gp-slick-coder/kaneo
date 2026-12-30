import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useBulkRequestStore } from "@/components/bulk-selection/bulk-request-store";
import useBulkSelectionStore, {
  useBacklogBulkSelectionStore,
} from "@/store/bulk-selection";
import {
  type SelectionChange,
  useApplyToSelection,
} from "./use-apply-to-selection";

const operations = {
  bulkChangeStatus: vi.fn(async () => {}),
  bulkPriority: vi.fn(async () => {}),
  bulkAssign: vi.fn(async () => {}),
  bulkDueDate: vi.fn(async () => {}),
  bulkArchive: vi.fn(async () => {}),
  bulkAddLabel: vi.fn(async () => {}),
};

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/task/use-bulk-operations", () => ({
  useBulkOperations: () => operations,
}));

const selected = () => [...useBulkSelectionStore.getState().selectedTaskIds];

const actionsFor = (taskId: string) =>
  renderHook(() => useApplyToSelection(taskId, useBulkSelectionStore)).result
    .current;
const applyTo = (taskId: string) => actionsFor(taskId).applyToSelection;

afterEach(() => {
  useBulkSelectionStore.getState().clearSelection();
  useBacklogBulkSelectionStore.getState().clearSelection();
  useBulkRequestStore.setState(useBulkRequestStore.getInitialState());
  vi.clearAllMocks();
});

describe("useApplyToSelection", () => {
  it.each([
    [
      { field: "status", value: "done" },
      "bulkChangeStatus",
      { status: "done" },
    ],
    [
      { field: "priority", value: "high" },
      "bulkPriority",
      { priority: "high" },
    ],
    [{ field: "userId", value: "" }, "bulkAssign", { userId: "" }],
    [{ field: "dueDate", value: null }, "bulkDueDate", { dueDate: null }],
    [{ field: "label", value: "bug" }, "bulkAddLabel", { labelId: "bug" }],
  ] as const)(
    "applies %o to every selected task and keeps them selected",
    async (change, operation, expected) => {
      useBulkSelectionStore.getState().selectTasks(["a", "b"]);

      await applyTo("b")(change satisfies SelectionChange);

      expect(operations[operation]).toHaveBeenCalledExactlyOnceWith({
        taskIds: ["a", "b"],
        ...expected,
      });
      expect(selected()).toEqual(["a", "b"]);
    },
  );

  it.each([
    ["board", "planned", useBulkSelectionStore, []],
    ["board", "archived", useBulkSelectionStore, []],
    ["backlog", "to-do", useBacklogBulkSelectionStore, []],
    ["backlog", "archived", useBacklogBulkSelectionStore, []],
    ["backlog", "planned", useBacklogBulkSelectionStore, ["a", "b"]],
  ])(
    "keeps only tasks that stay in view selected: %s to %s",
    async (_, status, store, remaining) => {
      store.getState().selectTasks(["a", "b"]);
      const { result } = renderHook(() => useApplyToSelection("a", store));

      await result.current.applyToSelection({
        field: "status",
        value: status,
      });

      expect([...store.getState().selectedTaskIds]).toEqual(remaining);
    },
  );

  it.each([
    ["the clicked task is not selected", ["a", "b"], "c"],
    ["it is the only selected task", ["a"], "a"],
  ])("leaves the change to the clicked task when %s", (_, ids, clicked) => {
    useBulkSelectionStore.getState().selectTasks(ids);

    expect(applyTo(clicked)({ field: "status", value: "done" })).toBeNull();
    expect(operations.bulkChangeStatus).not.toHaveBeenCalled();
    expect(selected()).toEqual(ids);
  });

  it("asks the bulk bar to confirm deleting the selection", () => {
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);

    expect(actionsFor("a").requestSelectionDelete()).toBe(true);
    expect(useBulkRequestStore.getState()).toMatchObject({
      request: "delete",
      temporaryTaskId: null,
    });
    expect(selected()).toEqual(["a", "b"]);
  });

  it.each([
    ["the clicked task is not selected", ["a", "b"], "c"],
    ["it is the only selected task", ["a"], "a"],
  ])("leaves deleting to the clicked task when %s", (_, ids, clicked) => {
    useBulkSelectionStore.getState().selectTasks(ids);

    expect(actionsFor(clicked).requestSelectionDelete()).toBe(false);
    expect(useBulkRequestStore.getState().request).toBeNull();
  });

  it("archives the selection with the bulk archive operation", async () => {
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);

    await applyTo("a")({ field: "status", value: "archived" });

    expect(operations.bulkArchive).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
    expect(operations.bulkChangeStatus).not.toHaveBeenCalled();
  });

  it("reports an incomplete archive and keeps the selection", async () => {
    operations.bulkArchive.mockRejectedValueOnce(new Error("internal"));
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);

    await expect(
      applyTo("a")({ field: "status", value: "archived" }),
    ).rejects.toThrow("tasks:bulk.archiveError");
    expect(selected()).toEqual(["a", "b"]);
  });

  it("keeps the selection when the change fails", async () => {
    operations.bulkChangeStatus.mockRejectedValueOnce(new Error("offline"));
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);

    await expect(
      applyTo("a")({ field: "status", value: "done" }),
    ).rejects.toThrow("offline");
    expect(selected()).toEqual(["a", "b"]);
  });
});
