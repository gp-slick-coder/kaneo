import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import { createApp } from "../../apps/api/src/index";
import { updateTaskStatus as syncTaskStatus } from "../../apps/api/src/plugins/github/services/task-service";
import { withIntegrationTask } from "../../apps/api/src/plugins/github/services/integration-task-scope";
import { queueStatusChange } from "../../apps/api/src/plugins/sync/status-change";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: vi.fn(async () => undefined),
}));

const editedAt = new Date("2026-01-02T03:04:05.000Z");

beforeEach(async () => {
  await resetTestDatabase();
  vi.mocked(publishEvent).mockClear();
});

type Row = { id: string; position: number | null; status: string };

async function setup(rows: Row[]) {
  const { user, workspace } = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  mockAuthenticatedSession(user);
  const { app } = createApp();
  const columnIds: Record<string, string> = {
    "to-do": columns.todo.id,
    "in-progress": columns.inProgress.id,
    done: columns.done.id,
  };
  await db.insert(schema.taskTable).values(
    rows.map(({ id, position, status }, index) => ({
      id,
      number: index + 1,
      title: id,
      projectId: project.id,
      position,
      status,
      columnId: columnIds[status] ?? null,
      updatedAt: editedAt,
    })),
  );

  const send = async (method: string, path: string, body: unknown) => {
    const response = await app.request(`/api/task${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(200);
  };
  const find = async (id: string) => {
    const task = await db.query.taskTable.findFirst({
      where: eq(schema.taskTable.id, id),
    });
    if (!task) throw new Error(`Missing task ${id}`);
    return task;
  };
  const put = async (id: string, status: string, position?: number) => {
    const task = await find(id);
    await send("PUT", `/${id}`, {
      title: task.title,
      description: "",
      priority: "low",
      projectId: project.id,
      status,
      position: position ?? task.position ?? 0,
    });
  };

  const paths = {
    status: (id: string, status: string) =>
      send("PUT", `/status/${id}`, { status }),
    patch: (id: string, status: string) => send("PATCH", `/${id}`, { status }),
    update: (id: string, status: string) => put(id, status),
    bulk: (id: string, status: string) =>
      send("PATCH", "/bulk", {
        taskIds: [id],
        operation: "updateStatus",
        value: status,
      }),
    sync: async (id: string, status: string) => {
      const [integration] = await db
        .insert(schema.integrationTable)
        .values({ projectId: project.id, type: "github", config: "{}" })
        .onConflictDoUpdate({
          target: [
            schema.integrationTable.projectId,
            schema.integrationTable.type,
          ],
          set: { config: "{}" },
        })
        .returning();
      await withIntegrationTask(
        id,
        { id: integration!.id, projectId: project.id },
        async (tx, afterCommit) => {
          const result = await syncTaskStatus(id, status, tx);
          queueStatusChange(afterCommit, result, workspace.id);
        },
      );
    },
  };

  const order = async (status: string) =>
    (
      await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.status, status))
        .orderBy(asc(schema.taskTable.position), asc(schema.taskTable.id))
    ).map((task) => task.id);

  return { user, project, paths, put, send, find, order };
}

const events = () => vi.mocked(publishEvent).mock.calls.map(([name]) => name);

const pathNames = ["status", "patch", "update", "bulk", "sync"] as const;

describe.each(pathNames)("status change through %s", (path) => {
  it("puts the task at the top of a populated column", async () => {
    const { paths, order } = await setup([
      { id: "a", position: 5, status: "done" },
      { id: "b", position: 9, status: "done" },
      { id: "moved", position: 7, status: "to-do" },
    ]);
    await paths[path]("moved", "done");
    expect(await order("done")).toEqual(["moved", "a", "b"]);
    expect(events()).not.toContain("tasks.reordered");
  });

  it.each(["done", "planned"])(
    "moves the task into an empty %s column and back on top",
    async (status) => {
      const { paths, order, find } = await setup([
        { id: "other", position: 5, status: "to-do" },
        { id: "moved", position: 7, status: "to-do" },
      ]);
      await paths[path]("moved", status);
      expect(await order(status)).toEqual(["moved"]);
      expect((await find("moved")).position).toBe(1024);
      await paths[path]("moved", "to-do");
      expect(await order("to-do")).toEqual(["moved", "other"]);
    },
  );

  it("leaves the task in place when the status stays", async () => {
    const { paths, order } = await setup([
      { id: "a", position: 5, status: "done" },
      { id: "moved", position: 7, status: "done" },
    ]);
    await paths[path]("moved", "done");
    expect(await order("done")).toEqual(["a", "moved"]);
  });

  it("goes below zero without touching the other tasks", async () => {
    const { paths, order, find } = await setup([
      { id: "unpositioned", position: null, status: "done" },
      { id: "b", position: 1, status: "done" },
      { id: "a", position: 0, status: "done" },
      { id: "moved", position: 7, status: "to-do" },
    ]);
    await paths[path]("moved", "done");
    expect(await order("done")).toEqual(["moved", "a", "b", "unpositioned"]);
    expect((await find("moved")).position).toBe(-1);
    for (const [id, position] of [
      ["a", 0],
      ["b", 1],
      ["unpositioned", null],
    ] as const)
      expect(await find(id)).toMatchObject({ position, updatedAt: editedAt });
    expect(events()).not.toContain("tasks.reordered");
  });
});

describe("status change placement", () => {
  it("respects a different position sent with a full update", async () => {
    const { put, find } = await setup([
      { id: "a", position: 5, status: "done" },
      { id: "moved", position: 7, status: "to-do" },
    ]);
    await put("moved", "done", 20);
    expect((await find("moved")).position).toBe(20);
  });

  it.each([5, 0, -5])(
    "keeps the board order of tasks moved together into a column starting at %i",
    async (first) => {
      const { send, order } = await setup([
        { id: "a", position: first, status: "done" },
        { id: "b", position: first + 1, status: "done" },
        // Reverse ID order, and one task that is in the column already.
        { id: "z", position: 1, status: "to-do" },
        { id: "y", position: 2, status: "to-do" },
        { id: "x", position: 3, status: "to-do" },
        { id: "w", position: 1, status: "in-progress" },
      ]);
      await send("PATCH", "/bulk", {
        taskIds: ["x", "w", "b", "z", "y"],
        operation: "updateStatus",
        value: "done",
      });
      // Board order: by column, then by place in it. "b" stays where it is.
      expect(await order("done")).toEqual(["z", "y", "x", "w", "a", "b"]);
    },
  );

  it.each(["status", "patch", "update", "bulk"] as const)(
    "does not wait for the other tasks of the column through %s",
    async (path) => {
      const { paths, order } = await setup([
        { id: "a", position: 0, status: "done" },
        { id: "z", position: 1, status: "to-do" },
      ]);
      await db.transaction(async (tx) => {
        // As a bulk edit of the column would, without the project lock.
        await tx.execute(sql`select id from task where id = 'a' for update`);
        await paths[path]("z", "done");
      });
      expect(await order("done")).toEqual(["z", "a"]);
    },
  );

  it.each([1024, 0])(
    "gives concurrent changes distinct positions (first position %i)",
    async (first) => {
      const ids = ["one", "two", "three", "four", "five"];
      const { paths, order } = await setup([
        { id: "a", position: first, status: "done" },
        ...ids.map((id, index) => ({
          id,
          position: index + 1,
          status: "to-do",
        })),
      ]);
      await Promise.all(
        pathNames.map((path, index) => paths[path](ids[index]!, "done")),
      );
      const done = await order("done");
      expect(done.at(-1)).toBe("a");
      const rows = await db.query.taskTable.findMany();
      expect(new Set(rows.map((row) => row.position)).size).toBe(6);
    },
  );
});
