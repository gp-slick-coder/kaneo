import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import setCustomFieldValue from "../../apps/api/src/custom-field/controllers/set-custom-field-value";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

async function createFixture() {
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
  const [estimate, customer] = await db
    .insert(schema.customFieldDefinitionTable)
    .values([
      { projectId: project.id, name: "Estimate", type: "number", position: 0 },
      { projectId: project.id, name: "Customer", type: "text", position: 1 },
    ])
    .returning();

  return { userId: member.user.id, project, task, estimate, customer };
}

function historyOf(taskId: string) {
  return db
    .select()
    .from(schema.activityTable)
    .where(eq(schema.activityTable.taskId, taskId))
    .orderBy(asc(schema.activityTable.createdAt));
}

describe("API integration: custom field history", () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it("records a change with the field name and both values", async () => {
    const { userId, project, task, estimate } = await createFixture();

    await setCustomFieldValue(task.id, estimate.id, "3", userId);

    const history = await historyOf(task.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      type: "custom_field_changed",
      userId,
      eventData: {
        fieldId: estimate.id,
        projectId: project.id,
        fieldName: "Estimate",
        fieldType: "number",
        oldValue: null,
        newValue: "3",
      },
    });
  });

  it("records nothing when the value stays the same", async () => {
    const { userId, task, estimate } = await createFixture();

    await setCustomFieldValue(task.id, estimate.id, "3", null);
    await setCustomFieldValue(task.id, estimate.id, "3", userId);

    expect(await historyOf(task.id)).toHaveLength(1);
  });

  it("merges quick edits of one field and keeps other fields apart", async () => {
    const { userId, task, estimate, customer } = await createFixture();

    await setCustomFieldValue(task.id, estimate.id, "3", userId);
    await setCustomFieldValue(task.id, estimate.id, "5", userId);
    await setCustomFieldValue(task.id, customer.id, "ACME", userId);
    await setCustomFieldValue(task.id, customer.id, "", userId);

    const history = await historyOf(task.id);
    expect(history).toHaveLength(1);
    expect(history[0]?.eventData).toMatchObject({
      fieldId: estimate.id,
      oldValue: null,
      newValue: "5",
    });

    await setCustomFieldValue(task.id, customer.id, "ACME", userId);
    await setCustomFieldValue(task.id, estimate.id, "", userId);

    expect((await historyOf(task.id)).map((row) => row.eventData)).toEqual([
      expect.objectContaining({ fieldId: estimate.id, newValue: "5" }),
      expect.objectContaining({ fieldId: customer.id, newValue: "ACME" }),
      expect.objectContaining({
        fieldId: estimate.id,
        oldValue: "5",
        newValue: null,
      }),
    ]);
  });
});
