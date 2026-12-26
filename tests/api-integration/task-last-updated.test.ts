import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import setCustomFieldValue from "../../apps/api/src/custom-field/controllers/set-custom-field-value";
import bulkUpdateTasks from "../../apps/api/src/task/controllers/bulk-update-tasks";
import getTasks from "../../apps/api/src/task/controllers/get-tasks";
import { patchTask } from "../../apps/api/src/task/controllers/patch-task";
import reorderTasks from "../../apps/api/src/task/controllers/reorder-tasks";
import updateTaskPriority from "../../apps/api/src/task/controllers/update-task-priority";
import updateTaskRecurrence from "../../apps/api/src/task/controllers/update-task-recurrence";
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
  return { user, workspace, project, columns, first, second };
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

describe("what counts as an update", () => {
  async function moved(id: string) {
    return (await updatedAt(id))!.getTime() > later.getTime();
  }

  it("counts a single-field edit only when the value changes", async () => {
    const { user, first, second } = await fixture();
    const result = await updateTaskPriority({
      id: first.id,
      priority: "high",
      currentUserId: user.id,
    });
    expect(await moved(first.id)).toBe(true);
    expect(result.updatedAt).toEqual(await updatedAt(first.id));

    await updateTaskPriority({
      id: second.id,
      priority: second.priority,
      currentUserId: user.id,
    });
    expect(await updatedAt(second.id)).toEqual(later);
  });

  it("ignores a save that changes nothing", async () => {
    const { user, workspace, first } = await fixture();
    await patchTask(first.id, workspace.id, user.id, {
      title: first.title,
      priority: first.priority,
      status: first.status,
    });
    expect(await updatedAt(first.id)).toEqual(earlier);

    await patchTask(first.id, workspace.id, user.id, {
      startDate: "2026-03-01T00:00:00.000Z",
    });
    expect(await moved(first.id)).toBe(true);
  });

  it("counts bulk edits only for tasks that really change", async () => {
    const { user, first, second } = await fixture();
    await db
      .update(schema.taskTable)
      .set({ priority: "high" })
      .where(eq(schema.taskTable.id, second.id));
    await bulkUpdateTasks({
      taskIds: [first.id, second.id],
      operation: "updatePriority",
      value: "high",
      userId: user.id,
    });
    expect(await moved(first.id)).toBe(true);
    expect(await updatedAt(second.id)).toEqual(later);
  });

  it("counts bulk status and due date changes", async () => {
    const { user, columns, first, second } = await fixture();
    await bulkUpdateTasks({
      taskIds: [first.id],
      operation: "updateStatus",
      value: columns.done.slug,
      userId: user.id,
    });
    await bulkUpdateTasks({
      taskIds: [second.id],
      operation: "updateDueDate",
      value: "2026-03-01T00:00:00.000Z",
      userId: user.id,
    });
    expect(await moved(first.id)).toBe(true);
    expect(await moved(second.id)).toBe(true);
  });

  it("counts recurrence edits", async () => {
    const { user, first } = await fixture();
    await updateTaskRecurrence({
      id: first.id,
      recurrence: { frequency: "weekly", interval: 1 },
      currentUserId: user.id,
    });
    expect(await moved(first.id)).toBe(true);
  });

  it("counts custom field changes", async () => {
    const { user, project, first, second } = await fixture();
    const [field] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({ projectId: project.id, name: "Estimate", type: "text" })
      .returning();
    publish.mockClear();
    await setCustomFieldValue({
      taskId: first.id,
      fieldId: field.id,
      value: "3",
      userId: user.id,
      workspaceId: project.workspaceId,
    });
    expect(await moved(first.id)).toBe(true);
    expect(publish).toHaveBeenCalledWith("task.custom_field_changed", {
      taskId: first.id,
      projectId: project.id,
      workspaceId: project.workspaceId,
      userId: user.id,
      title: first.title,
      fieldId: field.id,
      fieldName: "Estimate",
      fieldType: "text",
      oldValue: null,
      newValue: "3",
    });

    await db.insert(schema.customFieldValueTable).values({
      taskId: second.id,
      fieldId: field.id,
      value: "5",
    });
    publish.mockClear();
    await setCustomFieldValue({
      taskId: second.id,
      fieldId: field.id,
      value: "5",
      userId: user.id,
      workspaceId: project.workspaceId,
    });
    expect(await updatedAt(second.id)).toEqual(later);
    expect(publish).not.toHaveBeenCalled();
  });

  it("ignores background writes such as migrations", async () => {
    const { columns, first } = await fixture();
    await db
      .update(schema.taskTable)
      .set({ columnId: columns.done.id, recurrence: null })
      .where(eq(schema.taskTable.id, first.id));
    expect(await updatedAt(first.id)).toEqual(earlier);
  });
});
