import { cleanup, render } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { Route } from "./tasks";

const m = vi.hoisted(() => ({
  taskId: undefined as string | undefined,
  openTask: undefined as { projectId: string } | undefined,
  board: undefined as unknown,
  socket: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    ...(options as object),
    useParams: () => ({ workspaceId: "w" }),
    useSearch: () => ({ taskId: m.taskId }),
  }),
  useNavigate: () => vi.fn(),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/use-project-websocket", () => ({
  useProjectWebSocket: m.socket,
}));
vi.mock("@/hooks/queries/task/use-get-task", () => ({
  default: () => ({ data: m.openTask }),
}));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: { id: "u" } }),
}));
vi.mock("@/components/workspace-tasks/use-workspace-task-view", () => ({
  useWorkspaceTaskView: () => ({
    board: m.board,
    filters: { hasActiveFilters: false },
    search: "",
  }),
}));
vi.mock("@/components/workspace-tasks/use-workspace-task-move", () => ({
  useWorkspaceTaskMove: () => vi.fn(),
}));
vi.mock("@/components/workspace-tasks/quick-filter-selection", () => ({
  quickFilterSelection: () => [],
  toggleQuickFilterAssignee: vi.fn(),
}));
vi.mock("@/components/common/workspace-layout", () => ({
  default: () => null,
}));
vi.mock("@/components/page-title", () => ({ default: () => null }));
vi.mock("@/components/kanban-board", () => ({ default: () => null }));
vi.mock("@/components/list-view", () => ({ default: () => null }));
vi.mock("@/components/task/task-details-sheet", () => ({
  default: () => null,
}));

const Page = (Route as unknown as { component: ComponentType }).component;

afterEach(cleanup);

it("receives live updates only for the project of an open task", () => {
  m.board = {
    columns: [{ tasks: [{ id: "task", projectId: "listed" }] }],
    plannedTasks: [],
    archivedTasks: [],
  };
  const { rerender } = render(<Page />);
  expect(m.socket).toHaveBeenLastCalledWith("");

  m.taskId = "task";
  rerender(<Page />);
  expect(m.socket).toHaveBeenLastCalledWith("listed");

  // The task itself is newer than the polled list, for example after a move.
  m.openTask = { projectId: "moved" };
  rerender(<Page />);
  expect(m.socket).toHaveBeenLastCalledWith("moved");

  m.taskId = undefined;
  rerender(<Page />);
  expect(m.socket).toHaveBeenLastCalledWith("");
});
