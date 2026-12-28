import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vite-plus/test";
import { invalidateTaskRelations } from "./invalidate-task-relations";

describe("invalidateTaskRelations", () => {
  it("marks the closed child's links stale after moving its parent", async () => {
    const client = new QueryClient();
    const key = ["task-relations", "child"];
    const link = { sourceTaskId: "parent", targetTaskId: "child" };
    const fetchRelations = vi
      .fn()
      .mockResolvedValue([{ ...link, sourceTask: { projectId: "old" } }]);
    await client.fetchQuery({ queryKey: key, queryFn: fetchRelations });

    await invalidateTaskRelations(client, "parent");

    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(fetchRelations).toHaveBeenCalledOnce();
    client.clear();
  });

  it("marks the moved task's empty list stale but leaves unrelated and project queries alone", async () => {
    const client = new QueryClient();
    const own = vi.fn().mockResolvedValue([]);
    await client.fetchQuery({
      queryKey: ["task-relations", "moved"],
      queryFn: own,
    });
    const untouched = [
      ["task-relations", "unrelated"],
      ["task-relations", "project", "project-1"],
      ["tasks", "project-1"],
    ];
    for (const key of untouched) {
      client.setQueryData(key, [
        { sourceTaskId: "other", targetTaskId: "another" },
      ]);
    }

    await invalidateTaskRelations(client, "moved");

    expect(
      client.getQueryState(["task-relations", "moved"])?.isInvalidated,
    ).toBe(true);
    expect(own).toHaveBeenCalledOnce();
    for (const key of untouched) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    }
    client.clear();
  });

  it.each(["initial", "background", "direct"])(
    "marks newly returned links from an older %s request stale",
    async (kind) => {
      const client = new QueryClient({
        defaultOptions: { queries: { refetchOnMount: false, retry: false } },
      });
      const key = ["task-relations", kind === "direct" ? "child" : "parent"];
      if (kind === "background") client.setQueryData(key, []);
      const stale = [
        {
          sourceTaskId: "parent",
          targetTaskId: "child",
          targetTask: { status: "done" },
        },
      ];
      let finish!: () => void;
      const response = new Promise<typeof stale>((resolve) => {
        finish = () => resolve(stale);
      });
      const fetchRelations = vi.fn().mockReturnValueOnce(response);
      const pending = client.fetchQuery({
        queryKey: key,
        queryFn: fetchRelations,
      });
      try {
        const first = invalidateTaskRelations(
          client,
          new Set(["child", "sibling"]),
        );
        const duplicate = invalidateTaskRelations(client, "child");
        expect(fetchRelations).toHaveBeenCalledOnce();
        finish();
        await Promise.all([pending, first, duplicate]);
        await vi.waitFor(() =>
          expect(client.getQueryState(key)?.isInvalidated).toBe(true),
        );
        expect(fetchRelations).toHaveBeenCalledOnce();
      } finally {
        finish();
        client.clear();
      }
    },
  );

  it("reloads an open list once its outdated first load lands", async () => {
    const client = new QueryClient();
    const link = { sourceTaskId: "parent", targetTaskId: "child" };
    let finish!: () => void;
    const load = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finish = () => resolve([link]);
        }),
      )
      .mockResolvedValue([]);
    const observer = new QueryObserver(client, {
      queryKey: ["task-relations", "parent"],
      queryFn: load,
    });
    const unsubscribe = observer.subscribe(() => {});
    try {
      const invalidated = invalidateTaskRelations(client, "child");
      finish();
      await invalidated;
      await vi.waitFor(() =>
        expect(observer.getCurrentResult().data).toEqual([]),
      );
      expect(load).toHaveBeenCalledTimes(2);
    } finally {
      finish();
      unsubscribe();
      client.clear();
    }
  });

  it("does not await or refetch unrelated in-flight lists or project edges", async () => {
    const client = new QueryClient();
    const peer = ["task-relations", "other"];
    const summary = ["task-relations", "project", "p"];
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const load = vi.fn(async (targetTaskId: string) => {
      await pending;
      return [{ sourceTaskId: "other", targetTaskId }];
    });
    const requests = [
      client.fetchQuery({ queryKey: peer, queryFn: () => load("different") }),
      client.fetchQuery({ queryKey: summary, queryFn: () => load("child") }),
    ];
    try {
      await invalidateTaskRelations(client, new Set(["child"]));
      finish();
      await Promise.all(requests);
      expect(load).toHaveBeenCalledTimes(2);
      expect(client.getQueryState(peer)?.isInvalidated).toBe(false);
      expect(client.getQueryState(summary)?.isInvalidated).toBe(false);
    } finally {
      finish();
      client.clear();
    }
  });

  it("ignores an abandoned list when the same key is reused", async () => {
    const client = new QueryClient();
    const key = ["task-relations", "parent"];
    const link = { sourceTaskId: "parent", targetTaskId: "child" };
    let finish!: () => void;
    const pending = client.fetchQuery({
      queryKey: key,
      queryFn: () =>
        new Promise((resolve) => {
          finish = () => resolve([link]);
        }),
    });
    try {
      await invalidateTaskRelations(client, "child");
      client.removeQueries({ queryKey: key });
      const fresh = [{ ...link, targetTask: { status: "archived" } }];
      const load = vi.fn(async () => fresh);
      await client.fetchQuery({ queryKey: key, queryFn: load });
      finish();
      await Promise.allSettled([pending]);
      expect(load).toHaveBeenCalledOnce();
      expect(client.getQueryData(key)).toEqual(fresh);
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    } finally {
      finish();
      client.clear();
    }
  });
});
