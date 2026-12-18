import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import createComment from "../../apps/api/src/activity/controllers/create-comment";
import updateTaskAssignee from "../../apps/api/src/task/controllers/update-task-assignee";
import updateTaskStatus from "../../apps/api/src/task/controllers/update-task-status";
import updateTaskTitle from "../../apps/api/src/task/controllers/update-task-title";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

async function createTaskFixture() {
  const member = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      title: "DNS Setup",
      status: "to-do",
      columnId: columns.todo.id,
      priority: "medium",
      number: 1,
      position: 1,
    })
    .returning();

  return { member, task };
}

function historyOf(taskId: string) {
  return db
    .select()
    .from(schema.activityTable)
    .where(eq(schema.activityTable.taskId, taskId))
    .orderBy(asc(schema.activityTable.createdAt));
}

function rename(taskId: string, title: string, userId: string) {
  return updateTaskTitle({ id: taskId, title, currentUserId: userId });
}

describe("API integration: merging repeated task changes", () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it("combines quick title edits by the same person into one entry", async () => {
    const { member, task } = await createTaskFixture();

    await rename(task.id, "DNS ChallSetup", member.user.id);
    await rename(task.id, "DNS ChallSetupge", member.user.id);
    await rename(task.id, "DNS Challenge Setup", member.user.id);

    const history = await historyOf(task.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      type: "title_changed",
      userId: member.user.id,
      eventData: { oldTitle: "DNS Setup", newTitle: "DNS Challenge Setup" },
    });
  });

  it("removes the entry when the title is changed back", async () => {
    const { member, task } = await createTaskFixture();

    await rename(task.id, "Typo", member.user.id);
    await rename(task.id, "DNS Setup", member.user.id);

    expect(await historyOf(task.id)).toHaveLength(0);
  });

  it("starts a new entry after five minutes", async () => {
    const { member, task } = await createTaskFixture();

    await rename(task.id, "First", member.user.id);
    await db
      .update(schema.activityTable)
      .set({
        createdAt: sql`created_at - interval '6 minutes'`,
        updatedAt: sql`updated_at - interval '6 minutes'`,
      })
      .where(eq(schema.activityTable.taskId, task.id));
    await rename(task.id, "Second", member.user.id);

    expect((await historyOf(task.id)).map((a) => a.eventData)).toEqual([
      { oldTitle: "DNS Setup", newTitle: "First" },
      { oldTitle: "First", newTitle: "Second" },
    ]);
  });

  it("keeps separate entries for different people", async () => {
    const { member, task } = await createTaskFixture();
    const [other] = await db
      .insert(schema.userTable)
      .values({
        id: "user-other",
        email: "user-other@example.com",
        emailVerified: true,
        name: "Other",
      })
      .returning();

    await rename(task.id, "First", member.user.id);
    await rename(task.id, "Second", other.id);

    expect(await historyOf(task.id)).toHaveLength(2);
  });

  it("starts a new entry when something else happened in between", async () => {
    const { member, task } = await createTaskFixture();

    await rename(task.id, "First", member.user.id);
    await createComment(task.id, member.user.id, "Looks good");
    await rename(task.id, "Second", member.user.id);

    expect((await historyOf(task.id)).map((a) => a.type)).toEqual([
      "title_changed",
      "comment",
      "title_changed",
    ]);
  });

  it("merges other kinds of changes too", async () => {
    const { member, task } = await createTaskFixture();
    const userId = member.user.id;

    await updateTaskStatus({
      id: task.id,
      status: "in-progress",
      currentUserId: userId,
    });
    await updateTaskStatus({
      id: task.id,
      status: "done",
      currentUserId: userId,
    });
    await updateTaskAssignee({ id: task.id, userId, currentUserId: userId });
    await updateTaskAssignee({
      id: task.id,
      userId: null,
      currentUserId: userId,
    });

    const history = await historyOf(task.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      type: "status_changed",
      eventData: { oldStatus: "to-do", newStatus: "done" },
    });
  });

  it("keeps a system unassignment separate from a later assignment", async () => {
    const { member, task } = await createTaskFixture();
    const userId = member.user.id;
    await db.insert(schema.activityTable).values({
      taskId: task.id,
      type: "unassigned",
      userId,
      content: null,
      eventData: {},
    });

    await updateTaskAssignee({ id: task.id, userId, currentUserId: userId });

    expect((await historyOf(task.id)).map((a) => a.type)).toEqual([
      "unassigned",
      "assignee_changed",
    ]);
  });

  it("keeps the time the change began", async () => {
    const { member, task } = await createTaskFixture();

    await rename(task.id, "First", member.user.id);
    const [first] = await historyOf(task.id);
    await rename(task.id, "Second", member.user.id);
    const [merged] = await historyOf(task.id);

    expect(merged.id).toBe(first.id);
    expect(merged.createdAt).toEqual(first.createdAt);
    expect(merged.updatedAt.getTime()).toBeGreaterThan(
      first.updatedAt.getTime(),
    );
  });
});
