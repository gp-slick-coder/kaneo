import { act, cleanup, renderHook } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { useProjectWebSocket } from "./use-project-websocket";

const { client, auth } = vi.hoisted(() => ({
  client: {
    getQueryCache: () => ({
      subscribe: () => () => {},
      findAll: () => [],
      get: () => undefined,
    }),
    defaultQueryOptions: () => ({ queryHash: "" }),
    removeQueries: vi.fn(),
    getQueryState: vi.fn(),
    cancelQueries: vi.fn().mockResolvedValue(undefined),
    invalidateQueries: vi.fn(),
    setQueryData: vi.fn(),
    setQueriesData: vi.fn(),
    getQueriesData: vi.fn().mockReturnValue([]),
    getQueryData: vi.fn(),
  },
  auth: { userId: "user-a" as string | null },
}));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => client }));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({
      data: auth.userId ? { user: { id: auth.userId } } : null,
    }),
  },
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));

class TestSocket {
  static OPEN = 1;
  static instances: TestSocket[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: ((event?: unknown) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  send = vi.fn();
  close = vi.fn(() => {
    this.readyState = 3;
  });
  constructor(public url: string) {
    TestSocket.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}

describe("project WebSocket connection checks", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", TestSocket);
    vi.stubEnv("VITE_API_URL", "http://localhost:1337");
    TestSocket.instances = [];
    auth.userId = "user-a";
    client.invalidateQueries.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const pong = { data: '{"type":"pong"}' };

  it("replaces a connection that stops answering", () => {
    const { unmount } = renderHook(() => useProjectWebSocket("project-a"));
    const dead = TestSocket.instances[0];
    act(() => {
      dead.open();
      dead.onmessage?.(pong);
      vi.advanceTimersByTime(30_000);
      dead.onmessage?.(pong);
      vi.advanceTimersByTime(39_000);
    });
    expect(dead.close).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(dead.close).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(1000));
    expect(TestSocket.instances).toHaveLength(2);
    // The browser may report the old close much later.
    act(() => {
      dead.onclose?.();
      vi.advanceTimersByTime(60_000);
    });
    expect(TestSocket.instances).toHaveLength(2);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps a connection to an API that never answers pings", () => {
    renderHook(() => useProjectWebSocket("project-a"));
    act(() => {
      TestSocket.instances[0].open();
      vi.advanceTimersByTime(120_000);
    });
    expect(TestSocket.instances).toHaveLength(1);
    expect(TestSocket.instances[0].close).not.toHaveBeenCalled();
  });

  it.each([
    ["visibilitychange", document],
    ["online", window],
  ] as const)("checks an open connection at once on %s", (type, target) => {
    renderHook(() => useProjectWebSocket("project-a"));
    const socket = TestSocket.instances[0];
    act(() => {
      socket.open();
      socket.onmessage?.(pong);
    });
    socket.send.mockClear();
    act(() => {
      target.dispatchEvent(new Event(type));
    });
    expect(socket.send).toHaveBeenCalledOnce();
    act(() => vi.advanceTimersByTime(11_000));
    expect(TestSocket.instances).toHaveLength(2);
  });

  it("reconnects when the network returns after retries ran out", () => {
    const { unmount } = renderHook(() => useProjectWebSocket("project-a"));
    act(() => {
      for (let retry = 0; retry < 6; retry++) {
        TestSocket.instances.at(-1)?.onclose?.();
        vi.advanceTimersByTime(16_000);
      }
    });
    expect(TestSocket.instances).toHaveLength(6);
    act(() => {
      window.dispatchEvent(new Event("online"));
      window.dispatchEvent(new Event("online"));
    });
    expect(TestSocket.instances).toHaveLength(7);
    unmount();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(TestSocket.instances).toHaveLength(7);
    expect(vi.getTimerCount()).toBe(0);
  });
});
