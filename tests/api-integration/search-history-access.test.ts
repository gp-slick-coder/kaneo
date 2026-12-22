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

type SearchResult = { type: string; id: string };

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
    await setCustomFieldValue(
      ctx.alphaTask.id,
      customer.id,
      "Acme Corp",
      ctx.owner.id,
    );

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
    await setCustomFieldValue(
      ctx.alphaTask.id,
      region.id,
      "Northwind",
      ctx.owner.id,
    );

    expect(await historyHits(ctx.workspace.id, "Acme Corp")).toHaveLength(1);
    expect(await historyHits(ctx.workspace.id, "Orchid Rollout")).toHaveLength(
      1,
    );

    mockAuthenticatedSession(betaOnly);
    expect(await historyHits(ctx.workspace.id, "Acme Corp")).toEqual([]);
    expect(await historyHits(ctx.workspace.id, "Orchid Rollout")).toEqual([]);
    // Details from projects the viewer can see stay searchable.
    expect(await historyHits(ctx.workspace.id, "Northwind")).toHaveLength(1);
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
