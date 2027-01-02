import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import {
  customFieldsKey,
  projectFieldValuesKey,
  taskFieldValuesKey,
} from "@/lib/custom-field-query-keys";
import { useProjectWebSocket } from "./use-project-websocket";

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "u" } } }) },
}));
vi.mock("@/fetchers/task/get-task", () => ({
  default: () => Promise.resolve({ id: "a", projectId: "p" }),
}));

class Socket {
  static current: Socket;
  onmessage?: (event: { data: string }) => void;
  constructor() {
    Socket.current = this;
  }
  send() {}
  close() {}
  message(type: string, rest: Record<string, unknown> = {}) {
    this.onmessage?.({
      data: JSON.stringify({ type, projectId: "p", ...rest }),
    });
  }
}

const boardKey = ["tasks", "p"];
const history = ["activities", "a"];
let client: QueryClient;

const stale = (key: readonly string[]) =>
  client.getQueryState(key)?.isInvalidated;

function startBoardLoad() {
  let finish!: () => void;
  const pending = new Promise((resolve) => {
    finish = () => resolve(null);
  });
  const stop = new QueryObserver(client, {
    queryKey: boardKey,
    queryFn: () => pending,
  }).subscribe(() => {});
  return { finish, stop };
}

beforeEach(() => {
  vi.stubGlobal("WebSocket", Socket);
  client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, retry: false } },
  });
  for (const key of [
    history,
    customFieldsKey("p"),
    projectFieldValuesKey("p"),
    taskFieldValuesKey("a"),
  ])
    client.setQueryData(key, []);
  renderHook(() => useProjectWebSocket("p"), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

it.each(["TASK_UPDATED", "TASK_MOVED", "COMMENT_UPDATED"])(
  "refreshes an open task's history for %s",
  (type) => {
    Socket.current.message(type, { taskId: "a" });
    expect(stale(history)).toBe(true);
  },
);

it.each(["idle", "loading"])(
  "refreshes the history of reordered tasks while the board is %s",
  (board) => {
    const load = board === "loading" ? startBoardLoad() : undefined;
    Socket.current.message("TASKS_REORDERED", {
      tasks: [{ id: "a", position: 0, status: "doing" }],
    });
    expect(stale(history)).toBe(true);
    load?.stop();
  },
);

it("refreshes the history of a status change that arrives while the board loads", () => {
  const load = startBoardLoad();
  Socket.current.message("TASK_UPDATED", {
    taskId: "a",
    statusChangeId: "edit-1",
  });
  expect(stale(history)).toBe(true);
  load.stop();
});

it("leaves custom field values alone when only the task changed", () => {
  Socket.current.message("TASK_UPDATED", { taskId: "a" });
  expect(stale(taskFieldValuesKey("a"))).toBe(false);
});

it("refreshes field definitions and every task's values after a field edit", async () => {
  Socket.current.message("PROJECT_UPDATED", { customFieldsChanged: true });
  await vi.waitFor(() => {
    expect(stale(customFieldsKey("p"))).toBe(true);
    expect(stale(projectFieldValuesKey("p"))).toBe(true);
    expect(stale(taskFieldValuesKey("a"))).toBe(true);
  });
});

it("keeps a custom field refresh when a later edit coalesces with it during a board load", async () => {
  const { finish, stop } = startBoardLoad();
  Socket.current.message("PROJECT_UPDATED", { customFieldsChanged: true });
  Socket.current.message("PROJECT_UPDATED");
  expect(stale(customFieldsKey("p"))).toBe(false);
  await act(async () => finish());
  await vi.waitFor(() => expect(stale(customFieldsKey("p"))).toBe(true));
  stop();
});
