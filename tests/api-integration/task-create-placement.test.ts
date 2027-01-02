import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { publishEvent } from "../../apps/api/src/events";
import { createApp } from "../../apps/api/src/index";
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

async function setup() {
  const member = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  mockAuthenticatedSession(member.user);
  const { app } = createApp();
  const seed = async (
    rows: { id: string; position: number | null; status?: string }[],
  ) => {
    await db
      .update(schema.projectTable)
      .set({ lastTaskNumber: rows.length })
      .where(eq(schema.projectTable.id, project.id));
    await db.insert(schema.taskTable).values(
      rows.map(({ id, position, status = "to-do" }, index) => ({
        id,
        number: index + 1,
        title: id,
        projectId: project.id,
        position,
        status,
        columnId:
          status === "planned"
            ? null
            : status === "done"
              ? columns.done.id
              : columns.todo.id,
        updatedAt: editedAt,
      })),
    );
  };
  const create = (
    title: string,
    placement?: string,
    status = "to-do",
    parentTaskId?: string,
  ) =>
    app.request(`/api/task/${project.id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        description: "",
        priority: "low",
        status,
        placement,
        parentTaskId,
      }),
    });
  const order = async (status = "to-do") =>
    (
      await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.status, status))
        .orderBy(asc(schema.taskTable.position), asc(schema.taskTable.id))
    ).map((task) => task.title);
  return { project, seed, create, order };
}

const eventNames = () =>
  vi.mocked(publishEvent).mock.calls.map(([name]) => name);

describe("task creation placement", () => {
  it.each(["to-do", "planned"])(
    "puts each new %s task above the previous ones",
    async (status) => {
      const { create, order } = await setup();
      for (const title of ["one", "two", "three", "four"])
        expect((await create(title, "top", status)).status).toBe(200);
      expect(await order(status)).toEqual(["four", "three", "two", "one"]);
    },
  );

  it("goes to the top without a placement and appends with bottom", async () => {
    const { seed, create, order } = await setup();
    await seed([{ id: "a", position: 5 }]);
    await create("default");
    await create("bottom", "bottom");
    expect(await order()).toEqual(["default", "a", "bottom"]);
  });

  it("uses free room at the top without touching other tasks", async () => {
    const { seed, create } = await setup();
    await seed([{ id: "a", position: 5 }]);
    expect(await (await create("new", "top")).json()).toMatchObject({
      position: 4,
    });
    expect(eventNames()).not.toContain("tasks.reordered");
  });

  it("goes below zero without touching other tasks", async () => {
    const { seed, create, order } = await setup();
    await seed([
      { id: "unpositioned", position: null },
      { id: "c", position: 1 },
      { id: "b", position: 0 },
      { id: "a", position: 0 },
      { id: "legacy", position: -3 },
      { id: "elsewhere", position: -9, status: "done" },
    ]);
    expect(await (await create("new", "top")).json()).toMatchObject({
      position: -4,
    });
    expect(await order()).toEqual([
      "new",
      "legacy",
      "a",
      "b",
      "c",
      "unpositioned",
    ]);
    const existing = await db.query.taskTable.findMany({
      where: eq(schema.taskTable.updatedAt, editedAt),
    });
    expect(
      Object.fromEntries(existing.map((task) => [task.id, task.position])),
    ).toEqual({
      unpositioned: null,
      c: 1,
      b: 0,
      a: 0,
      legacy: -3,
      elsewhere: -9,
    });
    expect(eventNames()).not.toContain("tasks.reordered");
  });

  it("places the task above unlinked legacy tasks shown in the column", async () => {
    const { seed, create, order } = await setup();
    await seed([
      { id: "linked", position: 9 },
      { id: "unlinked", position: 3 },
    ]);
    await db
      .update(schema.taskTable)
      .set({ columnId: null })
      .where(eq(schema.taskTable.id, "unlinked"));
    await create("new", "top");
    expect(await order()).toEqual(["new", "unlinked", "linked"]);
  });

  it("appends below unlinked legacy tasks shown in the column", async () => {
    const { seed, create, order } = await setup();
    await seed([
      { id: "linked", position: 3 },
      { id: "unlinked", position: 9 },
    ]);
    await db
      .update(schema.taskTable)
      .set({ columnId: null })
      .where(eq(schema.taskTable.id, "unlinked"));
    await create("new", "bottom");
    expect(await order()).toEqual(["linked", "unlinked", "new"]);
  });

  it("gives concurrent creates distinct positions", async () => {
    const { seed, create } = await setup();
    await seed([{ id: "a", position: 1 }]);
    const responses = await Promise.all(
      ["1", "2", "3", "4"].map((title) => create(title, "top")),
    );
    expect(responses.map((response) => response.status)).toEqual([
      200, 200, 200, 200,
    ]);
    const rows = await db.query.taskTable.findMany();
    expect(new Set(rows.map((row) => row.position)).size).toBe(5);
  });

  it("starts an empty column at 1024 and counts down from there", async () => {
    const { create } = await setup();
    for (const position of [1024, 1023, 1022])
      expect(await (await create("new", "top")).json()).toMatchObject({
        position,
      });
  });

  it.each([
    { name: "a plain task", parentTaskId: undefined, status: "to-do" },
    { name: "a subtask", parentTaskId: "b", status: "to-do" },
    {
      name: "a subtask from another column",
      parentTaskId: "b",
      status: "done",
    },
  ])(
    "does not wait for the other tasks of the column for $name",
    async ({ parentTaskId, status }) => {
      const { seed, create, order } = await setup();
      await seed([
        { id: "a", position: 0 },
        { id: "b", position: 1, status },
      ]);
      await db.transaction(async (tx) => {
        // As a bulk edit of the column would, without the project lock.
        await tx.execute(sql`select id from task where id = 'a' for update`);
        const response = await create("new", "top", "to-do", parentTaskId);
        expect(response.status).toBe(200);
      });
      expect((await order())[0]).toBe("new");
    },
  );

  it("rejects an unknown placement", async () => {
    const { create } = await setup();
    expect((await create("new", "middle")).status).toBe(400);
  });
});
