import { beforeEach, describe, expect, it } from "vite-plus/test";
import useBulkSelectionStore from "./bulk-selection";

const store = useBulkSelectionStore;

describe("hidden tasks", () => {
  beforeEach(() => {
    store.setState(store.getInitialState());
    store.getState().setAvailableTasks(["a", "b", "c"]);
  });

  it("deselects them and keeps the rest of the selection", () => {
    store.getState().selectAll();
    const submitted = store.getState().selectionTokens;
    store.getState().setAvailableTasks(["a", "c"]);

    expect(store.getState().selectedTaskIds).toEqual(new Set(["a", "c"]));
    expect([...store.getState().selectionTokens]).toEqual(
      [...submitted].filter(([id]) => id !== "b"),
    );
  });

  it("does not select them again when they reappear", () => {
    store.getState().selectTask("b");
    store.getState().setAvailableTasks([]);
    store.getState().setAvailableTasks(["a", "b", "c"]);

    expect(store.getState().selectedTaskIds.size).toBe(0);
    expect(store.getState().isSelectMode).toBe(false);
    expect(store.getState().selectionAnchorId).toBeNull();
  });

  it("drops the keyboard focus so shortcuts cannot act on them", () => {
    store.getState().setFocusedTask("b", "a/b");
    store.getState().setAvailableTasks(["a", "b"]);
    expect(store.getState().focusedTaskId).toBe("b");

    store.getState().setAvailableTasks(["a"]);
    expect(store.getState().focusedTaskId).toBeNull();
    expect(store.getState().focusedTaskRowId).toBeNull();
  });

  it("waits for a complete list before deciding what is hidden", () => {
    store.getState().selectAll();
    store.getState().setFocusedTask("c");
    store.getState().setAvailableTasks(["a"], true);

    expect(store.getState().selectedTaskIds).toEqual(new Set(["a", "b", "c"]));
    expect(store.getState().focusedTaskId).toBe("c");

    store.getState().setAvailableTasks(["a", "b"]);
    expect(store.getState().selectedTaskIds).toEqual(new Set(["a", "b"]));
    expect(store.getState().focusedTaskId).toBeNull();
  });

  it("drops everything for another list, even while it is still loading", () => {
    store.getState().setAvailableTasks(["a", "b", "c"], false, "first");
    store.getState().selectAll();
    store.getState().setSelectionAnchor("a");
    store.getState().setFocusedTask("b");
    store.getState().setAvailableTasks(["d"], true, "second");

    expect(store.getState().selectedTaskIds.size).toBe(0);
    expect(store.getState().isSelectMode).toBe(false);
    expect(store.getState().selectionAnchorId).toBeNull();
    expect(store.getState().focusedTaskId).toBeNull();
  });

  it("keeps the selection when the same list is shown again", () => {
    store.getState().setAvailableTasks(["a", "b", "c"], false, "first");
    store.getState().selectAll();
    store.getState().setAvailableTasks(["a"], true, "first");

    expect(store.getState().selectedTaskIds).toEqual(new Set(["a", "b", "c"]));
  });
});
