import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";
import type { ProjectTaskView } from "@/components/project/toolbar/use-project-task-view";
import useBulkSelectionStore, {
  useBacklogBulkSelectionStore,
} from "@/store/bulk-selection";
import { useReleaseHiddenTasks } from "./use-release-hidden-tasks";

type View = {
  shown?: string[];
  priority?: string[];
  search?: string;
  projectId?: string;
  hasData?: boolean;
};

const view = ({ shown, priority, search = "", hasData = false }: View) => {
  const tasks = shown?.map((id) => ({ id }));
  return {
    search,
    filters: {
      filters: { priority },
      customFieldValues: { hasData },
      subtaskSource: tasks && {
        columns: [{ tasks }],
        plannedTasks: tasks,
        archivedTasks: [],
      },
    },
  } as unknown as ProjectTaskView;
};

const renderView = (initialProps: View, scope: "board" | "backlog" = "board") =>
  renderHook(
    (props: View) =>
      useReleaseHiddenTasks(scope, props.projectId ?? "p", view(props)),
    { initialProps },
  );

const selected = () => [...useBulkSelectionStore.getState().selectedTaskIds];

afterEach(() => {
  useBulkSelectionStore.getState().clearSelection();
  useBacklogBulkSelectionStore.getState().clearSelection();
});

describe("useReleaseHiddenTasks", () => {
  it.each([
    ["board", useBulkSelectionStore],
    ["backlog", useBacklogBulkSelectionStore],
  ] as const)(
    "releases selected tasks that a change hides on the %s",
    (scope, store) => {
      store.getState().selectTasks(["a", "b"]);
      const { rerender } = renderView({ shown: ["a", "b"] }, scope);

      rerender({ shown: ["b"] });

      expect([...store.getState().selectedTaskIds]).toEqual(["b"]);
    },
  );

  it.each([
    ["the filter", { priority: ["low"] }],
    ["the search", { search: "fix" }],
    ["the project", { projectId: "other" }],
  ])("keeps the selection when %s changes", (_, change) => {
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);
    const { rerender } = renderView({ shown: ["a", "b"] });

    rerender({ shown: ["b"], ...change });

    expect(selected()).toEqual(["a", "b"]);
  });

  it("keeps the selection while custom field values arrive", () => {
    useBulkSelectionStore.getState().selectTasks(["a", "b"]);
    const { rerender } = renderView({ shown: ["a", "b"] });

    rerender({ shown: ["b"], hasData: true });

    expect(selected()).toEqual(["a", "b"]);
  });

  it("keeps selected tasks that were not shown before", () => {
    useBulkSelectionStore.getState().selectTasks(["a", "elsewhere"]);
    const { rerender } = renderView({});

    rerender({ shown: ["a"] });
    rerender({ shown: ["a", "b"] });

    expect(selected()).toEqual(["a", "elsewhere"]);
  });
});
