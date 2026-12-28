import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import setCustomFieldValue from "../../apps/api/src/custom-field/controllers/set-custom-field-value";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { createRestrictedWorkspace } from "./helpers/project-access/create-restricted-workspace";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

type Activity = { type: string; eventData: Record<string, unknown> | null };

beforeEach(resetTestDatabase);

async function customFieldChanges(path: string) {
  const response = await projectAccessApi()(path);
  expect(response.status).toBe(200);
  const activities = (await response.json()) as Activity[];
  return activities
    .filter((activity) => activity.type === "custom_field_changed")
    .map((activity) => activity.eventData);
}

describe("custom field history across projects", () => {
  it("hides values from a project the viewer can't see after a move", async () => {
    const ctx = await createRestrictedWorkspace();
    const betaOnly = await addWorkspaceMember(ctx.workspace.id);
    await restrictToProjects(ctx.workspace.id, betaOnly.id, [ctx.beta.id]);
    const [customer] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({
        projectId: ctx.alpha.id,
        name: "Customer",
        type: "text",
        position: 0,
      })
      .returning();
    await setCustomFieldValue({
      taskId: ctx.alphaTask.id,
      fieldId: customer.id,
      value: "Acme Corp",
      userId: ctx.owner.id,
      workspaceId: ctx.workspace.id,
    });

    mockAuthenticatedSession(ctx.owner);
    const moved = await projectAccessApi()(`/task/move/${ctx.alphaTask.id}`, {
      method: "PUT",
      body: { destinationProjectId: ctx.beta.id },
    });
    expect(moved.status).toBe(200);

    const taskHistory = `/activity/${ctx.alphaTask.id}`;
    const workspaceFeed = `/activity/workspace/${ctx.workspace.id}`;

    mockAuthenticatedSession(betaOnly);
    for (const path of [taskHistory, workspaceFeed]) {
      const changes = await customFieldChanges(path);
      expect(changes).toEqual([
        expect.objectContaining({
          projectId: ctx.alpha.id,
          fieldName: null,
          oldValue: null,
          newValue: null,
        }),
      ]);
      expect(JSON.stringify(changes)).not.toContain("Acme Corp");
      expect(JSON.stringify(changes)).not.toContain("Customer");
    }

    mockAuthenticatedSession(ctx.owner);
    for (const path of [taskHistory, workspaceFeed]) {
      expect(await customFieldChanges(path)).toEqual([
        expect.objectContaining({
          fieldName: "Customer",
          oldValue: null,
          newValue: "Acme Corp",
        }),
      ]);
    }
  });
});
