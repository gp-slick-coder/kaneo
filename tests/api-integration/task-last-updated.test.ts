import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import getTasks from "../../apps/api/src/task/controllers/get-tasks";
import reorderTasks from "../../apps/api/src/task/controllers/reorder-tasks";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const publish = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../apps/api/src/events", () => ({ publishEvent: publish }));

beforeEach(resetTestDatabase);

const earlier = new Date("2026-01-01T00:00:00Z");
const later = new Date("2026-02-01T00:00:00Z");

async function fixture() {
  const { user, workspace } = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  const [first, second] = await db
    .insert(schema.taskTable)
    .values([
      {
        projectId: project.id,
        number: 1,
        title: "First",
        status: columns.todo.slug,
        columnId: columns.todo.id,
        position: 0,
        updatedAt: earlier,
      },
      {
        projectId: project.id,
        number: 2,
        title: "Second",
        status: columns.todo.slug,
        columnId: columns.todo.id,
        position: 1,
        updatedAt: later,
      },
    ])
    .returning();
  return { user, project, columns, first, second };
}

async function updatedAt(id: string) {
  const task = await db.query.taskTable.findFirst({
    where: eq(schema.taskTable.id, id),
  });
  return task?.updatedAt;
}

describe("last updated time", () => {
  it("is not changed by reordering within a column", async () => {
    const { user, project, first, second } = await fixture();
    await reorderTasks(
      project.id,
      [
        { id: first.id, position: 1 },
        { id: second.id, position: 0 },
      ],
      user.id,
    );
    expect(await updatedAt(first.id)).toEqual(earlier);
    expect(await updatedAt(second.id)).toEqual(later);
  });

  it("is changed when a drag moves the task to another status", async () => {
    const { user, project, columns, first, second } = await fixture();
    const result = await reorderTasks(
      project.id,
      [
        { id: first.id, position: 0, status: columns.done.slug },
        { id: second.id, position: 0, status: columns.todo.slug },
      ],
      user.id,
    );
    const moved = (await updatedAt(first.id))!;
    expect(moved.getTime()).toBeGreaterThan(later.getTime());
    expect(await updatedAt(second.id)).toEqual(later);

    // Clients receive the server's time instead of guessing it.
    expect(result).toContainEqual(
      expect.objectContaining({ id: first.id, updatedAt: moved }),
    );
    expect(publish).toHaveBeenCalledWith(
      "tasks.reordered",
      expect.objectContaining({
        tasks: expect.arrayContaining([
          expect.objectContaining({
            id: first.id,
            updatedAt: moved.toISOString(),
          }),
          expect.objectContaining({
            id: second.id,
            updatedAt: later.toISOString(),
          }),
        ]),
      }),
    );
  });

  it("orders the task list by last updated time", async () => {
    const { project, first, second } = await fixture();
    const board = await getTasks(project.id, {
      sortBy: "updatedAt",
      sortOrder: "desc",
    });
    const tasks = board.data.columns.flatMap((column) => column.tasks);
    expect(tasks.map((task) => task.id)).toEqual([second.id, first.id]);
    expect(tasks[0].updatedAt).toEqual(later);
  });
});
