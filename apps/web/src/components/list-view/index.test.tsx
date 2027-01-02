import {
  QueryClient,
  QueryClientProvider,
  skipToken,
  useQuery,
} from "@tanstack/react-query";
import { type ReactNode, useMemo } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import useBulkSelectionStore from "@/store/bulk-selection";
import type { ProjectWithTasks } from "@/types/project";
import ListView from "./index";

const queryClient = new QueryClient();

function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
const m = vi.hoisted(() => ({
  props: {} as {
    sensors?: unknown[];
    onDragEnd?: (event: DragEndEvent) => void;
    onDragStart?: (event: DragStartEvent) => void;
    onDragCancel?: () => void;
  },
  archive: {} as {
    onClose?: () => void;
    onConfirm?: () => void;
    disabled?: boolean;
    taskCount?: number;
  },
  mutate: vi.fn(),
  reorder: vi.fn(),
  relations: { data: [] as unknown[], isLoading: false, isError: false },
  relationsProjectId: undefined as string | undefined,
  refetchRelations: vi.fn(),
}));
vi.mock("@dnd-kit/core", async (original) => ({
  ...(await original<typeof import("@dnd-kit/core")>()),
  DndContext: (props: typeof m.props & { children: React.ReactNode }) => {
    m.props = props;
    return props.children;
  },
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ preloadRoute: () => Promise.resolve() }),
}));
vi.mock("@/hooks/mutations/task/use-bulk-archive-tasks", () => ({
  useBulkArchiveTasks: () => ({ mutateAsync: m.mutate, isPending: false }),
}));
vi.mock("@/fetchers/task/reorder-tasks", () => ({
  default: m.reorder,
}));
vi.mock("@/hooks/queries/task-relation/use-get-project-task-relations", () => ({
  default: (projectId: string) => {
    m.relationsProjectId = projectId;
    return { ...m.relations, refetch: m.refetchRelations };
  },
}));
vi.mock("./task-row", () => ({
  default: ({ rowId }: { rowId: string }) => rowId,
}));
vi.mock("../bulk-selection/bulk-toolbar", () => ({ default: () => null }));
vi.mock("../shared/modals/create-task-modal", () => ({ default: () => null }));
vi.mock("../shared/modals/archive-tasks-modal", () => ({
  ArchiveTasksModal: (props: typeof m.archive) => {
    m.archive = props;
    return null;
  },
}));
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  m.relations = { data: [], isLoading: false, isError: false };
  window.localStorage.clear();
});
it("disables drag sensors and rejects a pending drop on a partial list", () => {
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [
      {
        id: "todo",
        slug: "todo",
        name: "To do",
        tasks: [
          { id: "a", status: "todo", position: 0 },
          { id: "b", status: "todo", position: 1 },
        ],
      },
    ],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  const key = ["tasks", project.id];
  queryClient.setQueryData(key, project);
  const { rerender } = render(<ListView project={project} />, {
    wrapper: Providers,
  });
  expect(m.props.sensors?.length).toBeGreaterThan(0);
  rerender(<ListView project={project} disableDragDrop />);
  expect(m.props.sensors).toEqual([]);
  act(() =>
    m.props.onDragEnd?.({
      active: { id: "a" },
      over: { id: "b" },
    } as DragEndEvent),
  );
  expect(m.reorder).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(key)).toBe(project);
});

it("queues a filtered drop and keeps deleted rows out of both caches after refresh", async () => {
  const moving = { id: "moving", status: "todo", position: 0 };
  const hidden = {
    id: "hidden",
    status: "todo",
    position: 1,
    title: "Hidden child",
    description: "Keep this text",
    priority: "urgent",
  };
  const target = { id: "target", status: "doing", position: 0 };
  const removed = { id: "removed", status: "todo", position: 2 };
  const columns = [
    {
      id: "todo",
      slug: "todo",
      name: "To do",
      tasks: [moving, hidden, removed],
    },
    { id: "doing", slug: "doing", name: "Doing", tasks: [target] },
  ];
  const completeProject = {
    id: "p",
    workspaceId: "w",
    columns,
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  const shown = {
    ...completeProject,
    columns: [
      {
        ...completeProject.columns[0],
        tasks: [completeProject.columns[0].tasks[0]],
      },
      completeProject.columns[1],
    ],
  };
  const key = ["tasks", "p"];
  queryClient.setQueryData(key, completeProject);
  let finishRefresh!: (project: ProjectWithTasks) => void;
  void queryClient.fetchQuery({
    queryKey: key,
    queryFn: () =>
      new Promise<ProjectWithTasks>((resolve) => {
        finishRefresh = resolve;
      }),
  });
  render(<ListView project={shown} completeProject={completeProject} />, {
    wrapper: Providers,
  });
  act(() =>
    m.props.onDragEnd?.({
      active: { id: "moving" },
      over: { id: "target" },
    } as DragEndEvent),
  );
  expect(m.reorder).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(key)).toBe(completeProject);
  act(() =>
    finishRefresh({
      ...completeProject,
      columns: [
        { ...completeProject.columns[0], tasks: [moving, hidden] },
        completeProject.columns[1],
      ],
    } as ProjectWithTasks),
  );
  await waitFor(() => expect(m.reorder).toHaveBeenCalledOnce());
  const optimistic = queryClient.getQueryData<ProjectWithTasks>(["tasks", "p"]);
  expect(
    optimistic?.columns.map((column: { tasks: unknown[] }) => column.tasks),
  ).toEqual([[hidden], [target, { ...moving, position: 1, status: "doing" }]]);
  expect(m.reorder).toHaveBeenCalledExactlyOnceWith({
    projectId: "p",
    tasks: [{ id: "moving", position: 1, status: "doing" }],
    expectedTasks: [moving, hidden, target].map(({ id, status, position }) => ({
      id,
      status,
      position,
    })),
  });
});

it("shows a second filtered drop at once while the first is still being saved", async () => {
  const task = (id: string, position: number) => ({
    id,
    status: "todo",
    position,
  });
  const completeProject = {
    id: "p",
    workspaceId: "w",
    columns: [
      {
        id: "todo",
        slug: "todo",
        name: "To do",
        tasks: [task("a", 0), task("hidden", 1), task("b", 2), task("c", 3)],
      },
    ],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  const key = ["tasks", "p"];
  queryClient.setQueryData(key, completeProject);
  let save!: () => void;
  m.reorder.mockImplementationOnce(
    () => new Promise<void>((resolve) => (save = resolve)),
  );
  function Filtered() {
    const { data = completeProject } = useQuery<ProjectWithTasks>({
      queryKey: key,
      queryFn: skipToken,
    });
    const shown = useMemo(
      () => ({
        ...data,
        columns: data.columns.map((column) => ({
          ...column,
          tasks: column.tasks.filter((task) => task.id !== "hidden"),
        })),
      }),
      [data],
    );
    return <ListView project={shown} completeProject={data} />;
  }
  const { container } = render(<Filtered />, { wrapper: Providers });
  const drop = (id: string, over: string) =>
    act(() =>
      m.props.onDragEnd?.({
        active: { id },
        over: { id: over },
      } as DragEndEvent),
    );
  // The mocked rows render as their bare IDs, after the section header.
  const shows = (order: string) => expect(container).toHaveTextContent(order);

  drop("a", "b");
  await waitFor(() => expect(m.reorder).toHaveBeenCalledOnce());
  drop("c", "b");
  shows("cba");
  expect(m.reorder).toHaveBeenCalledOnce();

  await act(async () => save());
  await waitFor(() => expect(m.reorder).toHaveBeenCalledTimes(2));
  shows("cba");
});

it("blocks archive-all on partial boards and includes hidden tasks once complete", async () => {
  const column = {
    id: "done",
    columnId: "col-done",
    name: "Done",
    slug: "done",
    isFinal: true,
    tasks: [{ id: "a" }],
  };
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [column],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  const { rerender } = render(<ListView project={project} />, {
    wrapper: Providers,
  });
  fireEvent.click(screen.getByTitle(/archiveAllTooltip/));
  const swapped = {
    ...project,
    columns: [
      {
        ...project.columns[0],
        tasks: [{ ...project.columns[0].tasks[0], id: "swap" }],
      },
    ],
  };
  rerender(<ListView project={project} completeProject={swapped} />);
  expect(m.archive.disabled).toBe(true);
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).not.toHaveBeenCalled();
  const complete = {
    ...project,
    columns: [
      {
        ...project.columns[0],
        tasks: [...project.columns[0].tasks, { id: "b" }],
      },
    ],
  } as unknown as ProjectWithTasks;
  rerender(<ListView project={complete} disableCollectionActions />);
  expect(screen.getByTitle(/archiveAllTooltip/).hasAttribute("disabled")).toBe(
    true,
  );
  expect(m.archive.disabled).toBe(true);
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).not.toHaveBeenCalled();
  rerender(<ListView project={project} completeProject={complete} />);
  expect(m.archive.disabled).toBe(true);
  expect(m.archive.taskCount).toBe(1);
  act(() => m.archive.onClose?.());
  fireEvent.click(screen.getByTitle(/archiveAllTooltip/));
  expect(m.archive.taskCount).toBe(2);
  m.mutate.mockResolvedValueOnce({ success: true, updatedCount: 2 });
  await act(async () => {
    await m.archive.onConfirm?.();
  });
  expect(m.mutate).toHaveBeenCalledExactlyOnceWith({
    taskIds: ["a", "b"],
    expectedColumn: {
      projectId: "p",
      workspaceId: "w",
      columnId: "col-done",
      slug: "done",
      name: "Done",
    },
  });
});

// Without relations every task renders as a top-level row, which reads
// exactly like a project with no subtasks. A failure has to say so, and let
// the viewer try again.
it("says when subtasks could not be loaded, and retries on request", () => {
  m.relations = {
    data: undefined as unknown as unknown[],
    isLoading: false,
    isError: true,
  };
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [{ id: "todo", slug: "todo", name: "To do", tasks: [] }],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;

  const { rerender } = render(<ListView project={project} />, {
    wrapper: Providers,
  });

  const alert = screen.getByRole("alert");
  fireEvent.click(within(alert).getByRole("button"));
  expect(m.refetchRelations).toHaveBeenCalledOnce();

  m.relations = { data: [], isLoading: false, isError: false };
  rerender(<ListView project={project} />);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("keeps header focus and collapses only the chosen duplicate-status section", () => {
  const project = {
    id: "p",
    workspaceId: "w",
    columns: ["First", "Second"].map((name) => ({
      id: "todo",
      slug: "todo",
      columnId: name,
      name,
      tasks: [{ id: `${name}-task`, status: "todo" }],
    })),
  } as unknown as ProjectWithTasks;
  render(<ListView project={project} />, { wrapper: Providers });
  const header = screen.getByRole("button", { name: /^Second/ });
  expect(screen.getByText("Second-task")).toBeInTheDocument();
  header.focus();
  fireEvent.click(header);
  expect(header).toHaveFocus();
  expect(screen.queryByText("Second-task")).not.toBeInTheDocument();
  expect(screen.getByText("First-task")).toBeInTheDocument();
  fireEvent.click(header);
  expect(header).toHaveFocus();
  expect(screen.getByText("Second-task")).toBeInTheDocument();
});

it("keeps collapsed lanes per project after the list view unmounts", () => {
  const makeProject = (id: string) =>
    ({
      id,
      workspaceId: "w",
      columns: [
        { id: "todo", slug: "todo", name: "To do", tasks: [] },
        { id: "done", slug: "done", name: "Done", tasks: [] },
      ],
      plannedTasks: [],
      archivedTasks: [],
    }) as unknown as ProjectWithTasks;
  const lane = (name: string) =>
    screen.getByRole("button", { name: new RegExp(`^${name}`) });

  const { unmount } = render(<ListView project={makeProject("p")} />, {
    wrapper: Providers,
  });
  fireEvent.click(lane("To do"));
  expect(lane("To do")).toHaveAttribute("aria-expanded", "false");
  // Visiting the backlog unmounts the list view.
  unmount();

  render(<ListView project={makeProject("p")} />, { wrapper: Providers });
  expect(lane("To do")).toHaveAttribute("aria-expanded", "false");
  expect(lane("Done")).toHaveAttribute("aria-expanded", "true");
  cleanup();

  render(<ListView project={makeProject("other")} />, { wrapper: Providers });
  expect(lane("To do")).toHaveAttribute("aria-expanded", "true");
});

it("only changes the status on status-only boards", () => {
  const project = {
    id: "workspace-board:w",
    workspaceId: "w",
    columns: [
      {
        id: "todo",
        slug: "todo",
        name: "To do",
        tasks: [{ id: "a", status: "todo", projectId: "p", position: 0 }],
      },
      {
        id: "doing",
        slug: "doing",
        name: "Doing",
        tasks: [{ id: "b", status: "doing", projectId: "q", position: 0 }],
      },
    ],
    plannedTasks: [],
    archivedTasks: [],
  } as unknown as ProjectWithTasks;
  const onTaskStatusChange = vi.fn();
  render(
    <ListView
      project={project}
      disableTaskCreation
      disableBulkActions
      disableSubtasks
      onTaskStatusChange={onTaskStatusChange}
    />,
    { wrapper: Providers },
  );
  expect(screen.queryByTitle(/listView.addTask/)).toBeNull();
  // The synthetic board id is no project; asking for its relations would 404.
  expect(m.relationsProjectId).toBe("");

  act(() =>
    m.props.onDragEnd?.({
      active: { id: "a" },
      over: { id: "b" },
    } as DragEndEvent),
  );
  expect(onTaskStatusChange).toHaveBeenCalledWith(
    expect.objectContaining({ id: "a" }),
    expect.objectContaining({ slug: "doing" }),
  );

  act(() =>
    m.props.onDragEnd?.({
      active: { id: "a" },
      over: { id: "todo" },
    } as DragEndEvent),
  );
  expect(onTaskStatusChange).toHaveBeenCalledTimes(1);
  expect(m.reorder).not.toHaveBeenCalled();
});

it("keeps the active drag source mounted until cancellation after scrolling", () => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(410);
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [
      {
        id: "todo",
        slug: "todo",
        name: "To do",
        tasks: Array.from({ length: 300 }, (_, i) => ({ id: "task-" + i })),
      },
    ],
  } as unknown as ProjectWithTasks;
  render(<ListView project={project} />, { wrapper: Providers });
  const scroll = screen
    .getByRole("button", { name: /^To do/ })
    .closest(".h-full")!;
  const source = screen.getByText("task-4");
  act(() =>
    m.props.onDragStart?.({ active: { id: "task-4" } } as DragStartEvent),
  );
  fireEvent.scroll(scroll, { target: { scrollTop: 41 * 155 } });
  expect(screen.getByText("task-155")).toBeInTheDocument();
  expect(screen.queryByText("task-12")).toBeNull();
  expect(source).toBeInTheDocument();
  act(() => m.props.onDragCancel?.());
  expect(source).not.toBeInTheDocument();
  expect(m.reorder).not.toHaveBeenCalled();
});

it("keeps a nested-only subtask selected until it is really hidden", () => {
  const parent = { id: "parent", status: "todo" };
  const child = { id: "child", status: "todo" };
  const column = { id: "todo", slug: "todo", name: "To do" };
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [{ ...column, tasks: [parent] }],
  } as unknown as ProjectWithTasks;
  const source = {
    ...project,
    columns: [{ ...column, tasks: [parent, child] }],
  } as unknown as ProjectWithTasks;
  const relations = [
    { sourceTaskId: "parent", targetTaskId: "child", relationType: "subtask" },
  ];
  window.localStorage.setItem(
    "kaneo:list-view:expanded-subtasks:p",
    JSON.stringify({ parent: true }),
  );
  useBulkSelectionStore.setState(useBulkSelectionStore.getInitialState());
  useBulkSelectionStore.getState().selectTasks(["child"]);
  const selected = () => [...useBulkSelectionStore.getState().selectedTaskIds];

  m.relations = { data: [], isLoading: true, isError: false };
  const view = <ListView project={project} subtaskSource={source} />;
  const { rerender } = render(view, { wrapper: Providers });
  expect(selected()).toEqual(["child"]);

  m.relations = { data: relations, isLoading: false, isError: false };
  rerender(<ListView project={project} subtaskSource={source} />);
  act(() =>
    m.props.onDragStart?.({ active: { id: "parent" } } as DragStartEvent),
  );
  expect(selected()).toEqual(["child"]);
  act(() => m.props.onDragCancel?.());
  expect(selected()).toEqual(["child"]);

  fireEvent.click(screen.getByRole("button", { name: /^To do/ }));
  expect(selected()).toEqual([]);
});

it("waits for a pending filter before deselecting tasks", () => {
  const project = {
    id: "p",
    workspaceId: "w",
    columns: [
      { id: "todo", slug: "todo", name: "To do", tasks: [{ id: "a" }] },
    ],
  } as unknown as ProjectWithTasks;
  useBulkSelectionStore.setState(useBulkSelectionStore.getInitialState());
  useBulkSelectionStore.getState().selectTasks(["matching"]);
  const selected = () => [...useBulkSelectionStore.getState().selectedTaskIds];

  const { rerender } = render(<ListView project={project} filtersPending />, {
    wrapper: Providers,
  });
  expect(selected()).toEqual(["matching"]);
  rerender(<ListView project={project} />);
  expect(selected()).toEqual([]);
});
