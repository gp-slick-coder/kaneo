import { QueryClientProvider, QueryObserver } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useGetTasks } from "@/hooks/queries/task/use-get-tasks";
import queryClient from ".";

const { getTasks } = vi.hoisted(() => ({ getTasks: vi.fn() }));
vi.mock("@/fetchers/task/get-tasks", () => ({ default: getTasks }));

afterEach(() => {
  cleanup();
  queryClient.clear();
  getTasks.mockReset();
});

function wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function mount(
  queryFn: () => Promise<string>,
  queryKey: readonly string[] = ["closed-view"],
) {
  const observer = new QueryObserver(queryClient, {
    queryKey,
    queryFn,
  });
  return observer.subscribe(() => {});
}

it("keeps cached data when a view reopens without a change", () => {
  queryClient.setQueryData(["closed-view"], "cached");
  const queryFn = vi.fn().mockResolvedValue("latest");
  mount(queryFn)();
  expect(queryFn).not.toHaveBeenCalled();
});

it("loads data invalidated while the view was closed", async () => {
  queryClient.setQueryData(["closed-view"], "cached");
  await queryClient.invalidateQueries({ queryKey: ["closed-view"] });
  const queryFn = vi.fn().mockResolvedValue("latest");
  const unsubscribe = mount(queryFn);
  await vi.waitFor(() =>
    expect(queryClient.getQueryData(["closed-view"])).toBe("latest"),
  );
  expect(queryFn).toHaveBeenCalledOnce();
  unsubscribe();
});

// A default for a key prefix would win over the app-wide rule.
it("reloads calendar feed labels invalidated while closed", async () => {
  const key = ["labels", "workspace", "calendar", "project"];
  queryClient.setQueryData(key, "cached");
  await queryClient.invalidateQueries({ queryKey: key });
  const queryFn = vi.fn().mockResolvedValue("latest");
  const unsubscribe = mount(queryFn, key);
  await vi.waitFor(() => expect(queryClient.getQueryData(key)).toBe("latest"));
  unsubscribe();
});

it("reloads an invalidated task list for pickers that skip the mount reload", async () => {
  const key = ["tasks", "project"];
  queryClient.setQueryData(key, { columns: [] });
  getTasks.mockResolvedValue({ columns: [], plannedTasks: [] });
  const open = () =>
    renderHook(() => useGetTasks("project", { refetchOnMount: false }), {
      wrapper,
    });

  open().unmount();
  expect(getTasks).not.toHaveBeenCalled();

  await queryClient.invalidateQueries({ queryKey: key });
  open();
  await waitFor(() => expect(getTasks).toHaveBeenCalledOnce());
});
