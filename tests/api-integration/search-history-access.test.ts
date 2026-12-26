import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import setCustomFieldValue from "../../apps/api/src/custom-field/controllers/set-custom-field-value";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { createRestrictedWorkspace } from "./helpers/project-access/create-restricted-workspace";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

type SearchResult = { type: string; id: string; content?: string };

beforeEach(resetTestDatabase);

async function historyHits(workspaceId: string, query: string) {
  const response = await projectAccessApi()(
    `/search?workspaceId=${workspaceId}&q=${encodeURIComponent(query)}&type=activities`,
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as { results: SearchResult[] };
  return body.results.filter((result) => result.type === "activity");
}

describe("search across moved task history", () => {
  it("doesn't match details from a project the viewer can't see", async () => {
    const ctx = await createRestrictedWorkspace();
    await db
      .update(schema.projectTable)
      .set({ name: "Orchid Rollout" })
      .where(eq(schema.projectTable.id, ctx.alpha.id));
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
    const [region] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({
        projectId: ctx.beta.id,
        name: "Region",
        type: "text",
        position: 0,
      })
      .returning();
    await setCustomFieldValue({
      taskId: ctx.alphaTask.id,
      fieldId: region.id,
      value: "Northwind",
      userId: ctx.owner.id,
      workspaceId: ctx.workspace.id,
    });

    expect(await historyHits(ctx.workspace.id, "Acme Corp")).toMatchObject([
      { content: "set Customer to Acme Corp" },
    ]);
    expect(await historyHits(ctx.workspace.id, "Orchid Rollout")).toMatchObject(
      [{ content: `moved task from "Orchid Rollout" to "${ctx.beta.name}"` }],
    );

    mockAuthenticatedSession(betaOnly);
    expect(await historyHits(ctx.workspace.id, "Acme Corp")).toEqual([]);
    expect(await historyHits(ctx.workspace.id, "Orchid Rollout")).toEqual([]);
    // Details from projects the viewer can see stay searchable.
    expect(await historyHits(ctx.workspace.id, "Northwind")).toMatchObject([
      { content: "set Region to Northwind" },
    ]);
    // Entries found by their task's title don't show the hidden details.
    const byTitle = await historyHits(ctx.workspace.id, ctx.alphaTask.title);
    const contents = byTitle.map((hit) => hit.content);
    expect(contents).toContain("changed a custom field");
    expect(contents).toContain(
      `moved task from another project to "${ctx.beta.name}"`,
    );
    expect(JSON.stringify(byTitle)).not.toMatch(
      /Acme Corp|Customer|Orchid Rollout/,
    );
  });
});

describe("search across history details", () => {
  it("matches only what the history shows", async () => {
    const ctx = await createRestrictedWorkspace();
    await db.insert(schema.activityTable).values([
      {
        taskId: ctx.alphaTask.id,
        type: "title_changed",
        userId: ctx.owner.id,
        eventData: { oldTitle: "Draft plan", newTitle: "Launch plan" },
      },
      {
        taskId: ctx.alphaTask.id,
        type: "status_changed",
        userId: ctx.owner.id,
        eventData: { oldStatus: "to-do", newStatus: "in-progress" },
      },
      {
        taskId: ctx.alphaTask.id,
        type: "assignee_changed",
        userId: ctx.owner.id,
        eventData: {
          newAssigneeId: "assignee-id-zephyr",
          newAssignee: "Quinn",
          isSelfAssigned: false,
          oldAssigneeId: null,
        },
      },
      {
        taskId: ctx.alphaTask.id,
        type: "integration_synced",
        userId: ctx.owner.id,
        eventData: { secretNote: "Marigold" },
      },
    ]);

    mockAuthenticatedSession(ctx.owner);
    expect(await historyHits(ctx.workspace.id, "launch plan")).toHaveLength(1);
    expect(await historyHits(ctx.workspace.id, "in progress")).toHaveLength(1);
    expect(await historyHits(ctx.workspace.id, "Quinn")).toHaveLength(1);
    // Ids, technical keys and kinds of entries search doesn't list stay out.
    expect(await historyHits(ctx.workspace.id, "zephyr")).toEqual([]);
    expect(await historyHits(ctx.workspace.id, "newassignee")).toEqual([]);
    expect(await historyHits(ctx.workspace.id, "Marigold")).toEqual([]);
  });
});

describe("search results for custom field changes", () => {
  it("describes changed and cleared values", async () => {
    const ctx = await createRestrictedWorkspace();
    const estimate = {
      fieldId: "field-1",
      projectId: ctx.alpha.id,
      fieldName: "Estimate",
      fieldType: "number",
    };
    await db.insert(schema.activityTable).values([
      {
        taskId: ctx.alphaTask.id,
        type: "custom_field_changed",
        userId: ctx.owner.id,
        eventData: { ...estimate, oldValue: "3", newValue: "5" },
        createdAt: new Date("2026-01-02"),
      },
      {
        taskId: ctx.alphaTask.id,
        type: "custom_field_changed",
        userId: ctx.owner.id,
        eventData: { ...estimate, oldValue: "5", newValue: null },
        createdAt: new Date("2026-01-01"),
      },
    ]);

    mockAuthenticatedSession(ctx.owner);
    expect(await historyHits(ctx.workspace.id, "Estimate")).toMatchObject([
      { content: "changed Estimate from 3 to 5" },
      { content: "cleared Estimate" },
    ]);
  });
});

describe("search across a move from a hidden project", () => {
  it("matches the destination the history shows, not the hidden source", async () => {
    const ctx = await createRestrictedWorkspace();
    await db
      .update(schema.projectTable)
      .set({ name: "Orchid Rollout" })
      .where(eq(schema.projectTable.id, ctx.alpha.id));
    await db
      .update(schema.projectTable)
      .set({ name: "Tulip Launch" })
      .where(eq(schema.projectTable.id, ctx.beta.id));
    const betaOnly = await addWorkspaceMember(ctx.workspace.id);
    await restrictToProjects(ctx.workspace.id, betaOnly.id, [ctx.beta.id]);

    mockAuthenticatedSession(ctx.owner);
    const moved = await projectAccessApi()(`/task/move/${ctx.alphaTask.id}`, {
      method: "PUT",
      body: { destinationProjectId: ctx.beta.id },
    });
    expect(moved.status).toBe(200);

    mockAuthenticatedSession(betaOnly);
    expect(await historyHits(ctx.workspace.id, "Tulip Launch")).toHaveLength(1);
    expect(await historyHits(ctx.workspace.id, "Orchid Rollout")).toEqual([]);
  });
});
