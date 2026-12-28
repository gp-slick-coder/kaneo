import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vite-plus/test";
import { invalidateTaskRelationList } from "./invalidate-task-relation-list";

const key = ["task-relations", "task"];

describe("invalidateTaskRelationList", () => {
  it("reloads a closed list only when it is reopened", async () => {
    const client = new QueryClient();
    const load = vi.fn().mockResolvedValue(["new"]);
    client.setQueryDefaults(key, { queryFn: load });
    client.setQueryData(key, ["old"]);

    await invalidateTaskRelationList(client, "task");

    expect(load).not.toHaveBeenCalled();
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    const observer = new QueryObserver(client, {
      queryKey: key,
      refetchOnMount: ({ state }) => state.isInvalidated,
    });
    const unsubscribe = observer.subscribe(() => {});
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data).toEqual(["new"]),
    );
    unsubscribe();
    client.clear();
  });

  it("keeps a closed list stale when an earlier request lands afterwards", async () => {
    const client = new QueryClient();
    client.setQueryData(key, ["old"]);
    let finish!: () => void;
    const pending = client.fetchQuery({
      queryKey: key,
      queryFn: () =>
        new Promise<string[]>((resolve) => {
          finish = () => resolve(["outdated"]);
        }),
    });

    await invalidateTaskRelationList(client, "task");
    finish();
    await pending;

    await vi.waitFor(() =>
      expect(client.getQueryState(key)?.isInvalidated).toBe(true),
    );
    expect(client.getQueryData(key)).toEqual(["outdated"]);
    client.clear();
  });
});
