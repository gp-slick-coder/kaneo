import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import TaskRelations from "./task-relations";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  tasks: vi.fn(),
  relations: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/hooks/queries/task/use-get-tasks", () => ({
  useGetTasks: () => mocks.tasks(),
}));
vi.mock("@/hooks/queries/task-relation/use-get-task-relations", () => ({
  default: () => mocks.relations(),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: { slug: "TEST" } }),
}));
vi.mock("@/hooks/queries/workspace/use-workspace-by-id", () => ({
  default: () => ({ id: "workspace" }),
}));
vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({ useGetActiveWorkspaceUsers: () => ({ data: undefined }) }),
);
vi.mock("@/hooks/mutations/task-relation/use-create-task-relation", () => ({
  default: () => ({ mutateAsync: mocks.create }),
}));
vi.mock("@/hooks/mutations/task-relation/use-delete-task-relation", () => ({
  default: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateTasks: () => true }),
}));
vi.mock("./sections/use-project-slugs", () => ({
  useProjectSlugs: () => () => "",
}));

const task = (id: string, number: number, status: string) => ({
  id,
  number,
  status,
  title: `Task ${id}`,
});

beforeEach(() => {
  mocks.create.mockResolvedValue({});
  mocks.relations.mockReturnValue({ data: [] });
  mocks.tasks.mockReturnValue({
    data: {
      columns: [
        {
          id: "to-do",
          tasks: [task("current", 1, "to-do"), task("open", 2, "to-do")],
        },
      ],
      plannedTasks: [task("later", 3, "planned")],
      archivedTasks: [task("old", 4, "archived")],
    },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function openPicker() {
  render(
    <TaskRelations
      taskId="current"
      projectId="project"
      workspaceId="workspace"
    />,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "tasks:subtasks.addAction tasks:relations.title",
    }),
  );
}

describe("TaskRelations picker", () => {
  it("offers board and planned tasks, but no archived ones", () => {
    openPicker();

    expect(screen.getByRole("option", { name: /Task open/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Task later/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Task current/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /Task old/ })).toBeNull();
  });

  it("searches by the shown ID and title, not by other task data", () => {
    openPicker();
    const search = (value: string) =>
      fireEvent.change(
        screen.getByPlaceholderText("tasks:relations.searchPlaceholder"),
        { target: { value } },
      );
    const shown = () =>
      screen.queryAllByRole("option").map((option) => option.textContent);

    search("test-3");
    expect(shown()).toEqual(["TEST-3Task later"]);

    // A status and a field name, both part of the task but not of its row.
    for (const hidden of ["planned", "number"]) {
      search(hidden);
      expect(shown()).toEqual([]);
    }
  });

  it("finds a planned task by its title and links it", async () => {
    openPicker();

    fireEvent.change(
      screen.getByPlaceholderText("tasks:relations.searchPlaceholder"),
      { target: { value: "later" } },
    );
    expect(screen.queryByRole("option", { name: /Task open/ })).toBeNull();
    fireEvent.click(screen.getByRole("option", { name: /Task later/ }));

    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        sourceTaskId: "current",
        targetTaskId: "later",
        relationType: "related",
      }),
    );
  });
});
