import { asc, eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { repairTaskColumnLinks } from "../../apps/api/src/migrations/task-column-link-repair";
import getTasks from "../../apps/api/src/task/controllers/get-tasks";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const updatedAt = new Date("2026-01-01T00:00:00Z");

beforeEach(resetTestDatabase);

async function setup() {
  const { workspace } = await createWorkspaceMember();
  const fixture = await createProjectFixture({ workspaceId: workspace.id });
  const other = await createProjectFixture({ workspaceId: workspace.id });
  let number = 0;
  async function addTask(status: string, columnId: string | null) {
    number++;
    const [task] = await db
      .insert(schema.taskTable)
      .values({
        projectId: fixture.project.id,
        title: `Task ${number}`,
        number,
        position: number,
        status,
        columnId,
        updatedAt,
      })
      .returning();
    return task;
  }
  return { ...fixture, other, addTask };
}

function readTasks() {
  return db
    .select()
    .from(schema.taskTable)
    .orderBy(asc(schema.taskTable.number));
}

async function readBoard(projectId: string) {
  const { data } = await getTasks(projectId);
  return data.columns.map((column) => ({
    id: "columnId" in column ? column.columnId : null,
    tasks: column.tasks.map((task) => task.id),
  }));
}

it("links tasks to the column the board shows them in and changes nothing else", async () => {
  const { project, columns, other, addTask } = await setup();
  await addTask("done", null);
  await addTask("done", columns.todo.id);
  await addTask("to-do", other.columns.todo.id);
  await addTask("in-progress", columns.inProgress.id);
  await addTask("unknown", null);
  await addTask("unknown", columns.todo.id);
  await addTask("planned", null);
  await addTask("archived", columns.done.id);
  const before = await readTasks();
  const board = await readBoard(project.id);

  await repairTaskColumnLinks();

  const after = await readTasks();
  expect(after.map((task) => task.columnId)).toEqual([
    columns.done.id,
    columns.done.id,
    columns.todo.id,
    columns.inProgress.id,
    null,
    columns.todo.id,
    null,
    columns.done.id,
  ]);
  // A database trigger counts link changes in statusRevision.
  const rest = (tasks: typeof before) =>
    tasks.map(({ columnId: _, statusRevision: __, ...task }) => task);
  expect(rest(after)).toEqual(rest(before));
  expect(await readBoard(project.id)).toEqual(board);
  expect(await db.select().from(schema.activityTable)).toEqual([]);
});

it("follows the board when two columns share a slug", async () => {
  const { project, columns, addTask } = await setup();
  const [open] = await db
    .insert(schema.columnTable)
    .values({
      projectId: project.id,
      name: "Almost done",
      slug: "done",
      position: 9,
      isFinal: false,
    })
    .returning();
  const unlinked = await addTask("done", null);
  const linked = await addTask("done", columns.done.id);
  const board = await readBoard(project.id);

  await repairTaskColumnLinks();

  expect(await readTasks()).toMatchObject([
    { id: unlinked.id, columnId: open.id },
    { id: linked.id, columnId: columns.done.id },
  ]);
  expect(await readBoard(project.id)).toEqual(board);
});

it("runs once, even when several instances start together", async () => {
  const { columns, addTask } = await setup();
  const task = await addTask("done", null);
  await Promise.all([repairTaskColumnLinks(), repairTaskColumnLinks()]);
  expect(await readTasks()).toMatchObject([{ columnId: columns.done.id }]);
  expect(await db.select().from(schema.dataMigrationTable)).toEqual([
    expect.objectContaining({ id: "task-column-links-v1" }),
  ]);

  await db
    .update(schema.taskTable)
    .set({ columnId: null })
    .where(eq(schema.taskTable.id, task.id));
  await repairTaskColumnLinks();
  expect(await readTasks()).toMatchObject([{ columnId: null }]);
});
