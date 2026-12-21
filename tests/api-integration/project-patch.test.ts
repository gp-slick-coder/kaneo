import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

async function setup(role: string) {
  const member = await createWorkspaceMember({ role });
  const { project } = await createProjectFixture({
    workspaceId: member.workspace.id,
    name: "Design",
    slug: "DES",
  });
  mockAuthenticatedSession(member.user);
  const { app } = createApp();
  const patch = (body: Record<string, unknown>, id = project.id) =>
    app.request(`/api/project/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const stored = async () =>
    db.query.projectTable.findFirst({
      where: eq(schema.projectTable.id, project.id),
    });
  return { member, project, patch, stored };
}

describe("API integration: partial project update", () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  it("changes only the provided fields", async () => {
    const { patch, stored } = await setup("admin");
    await db
      .update(schema.projectTable)
      .set({ description: "Parallel edit", isPublic: true })
      .where(eq(schema.projectTable.name, "Design"));

    const response = await patch({ timeTrackingEnabled: true });

    expect(response.status).toBe(200);
    expect(await stored()).toMatchObject({
      name: "Design",
      slug: "DES",
      icon: "Folder",
      description: "Parallel edit",
      isPublic: true,
      timeTrackingEnabled: true,
    });

    expect((await patch({ name: "Design 2" })).status).toBe(200);
    expect(await stored()).toMatchObject({
      name: "Design 2",
      description: "Parallel edit",
      timeTrackingEnabled: true,
    });
  });

  it("returns the project unchanged for an empty body", async () => {
    const { patch, project } = await setup("admin");

    const response = await patch({});

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: project.id,
      name: "Design",
    });
  });

  it("rejects a key used by another project in the workspace", async () => {
    const { member, patch, stored } = await setup("admin");
    await createProjectFixture({
      workspaceId: member.workspace.id,
      name: "Kanban",
      slug: "KAN",
    });

    expect((await patch({ slug: "KAN" })).status).toBe(409);
    expect((await stored())?.slug).toBe("DES");
  });

  it("requires project:update", async () => {
    const { patch, stored } = await setup("viewer");

    expect((await patch({ name: "Nope" })).status).toBe(403);
    expect((await stored())?.name).toBe("Design");
  });

  it("needs project:share only when visibility is sent", async () => {
    const { member, patch, stored } = await setup("limited");
    await db.insert(schema.workspaceRoleTable).values({
      workspaceId: member.workspace.id,
      role: "limited",
      permission: JSON.stringify({ project: ["read", "update"] }),
    });

    expect((await patch({ isPublic: true })).status).toBe(403);
    expect((await stored())?.isPublic).toBe(false);
    expect((await patch({ description: "Notes" })).status).toBe(200);
    expect((await stored())?.description).toBe("Notes");
  });

  it("refuses a project in another workspace", async () => {
    const { patch } = await setup("admin");
    const other = await createWorkspaceMember();
    const { project: foreign } = await createProjectFixture({
      workspaceId: other.workspace.id,
    });

    const response = await patch({ name: "Hijack" }, foreign.id);

    expect(response.status).not.toBe(200);
    expect(
      (
        await db.query.projectTable.findFirst({
          where: eq(schema.projectTable.id, foreign.id),
        })
      )?.name,
    ).not.toBe("Hijack");
  });
});
