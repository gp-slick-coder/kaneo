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

beforeEach(resetTestDatabase);

async function fixture(permissions: Record<string, string[]>) {
  const member = await createWorkspaceMember({ role: "limited" });
  const { project } = await createProjectFixture({
    workspaceId: member.workspace.id,
    name: "Website",
    slug: "WEB",
  });
  await db
    .update(schema.projectTable)
    .set({ description: "Marketing site", icon: "Globe" })
    .where(eq(schema.projectTable.id, project.id));
  await db.insert(schema.workspaceRoleTable).values({
    workspaceId: member.workspace.id,
    role: "limited",
    permission: JSON.stringify(permissions),
  });
  mockAuthenticatedSession(member.user);
  const { app } = createApp();
  const put = (body: Record<string, unknown>) =>
    app.request(`/api/project/${project.id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const stored = async () =>
    db.query.projectTable.findFirst({
      where: eq(schema.projectTable.id, project.id),
    });
  return { put, stored, workspaceId: member.workspace.id };
}

describe("partial project updates", () => {
  it("changes only the fields in the body", async () => {
    const { put, stored } = await fixture({
      project: ["read", "update", "share"],
    });
    const before = await stored();

    const toggled = await put({ timeTrackingEnabled: true });
    expect(toggled.status).toBe(200);
    expect(await stored()).toMatchObject({
      name: "Website",
      slug: "WEB",
      description: "Marketing site",
      icon: "Globe",
      isPublic: before?.isPublic,
      includeSubtasks: before?.includeSubtasks,
      timeTrackingEnabled: true,
    });

    expect((await put({ name: "Website 2" })).status).toBe(200);
    expect(await stored()).toMatchObject({
      name: "Website 2",
      slug: "WEB",
      description: "Marketing site",
      timeTrackingEnabled: true,
    });
  });

  it("leaves the project as it is for an empty body", async () => {
    const { put, stored } = await fixture({ project: ["read", "update"] });
    const before = await stored();

    const response = await put({});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ name: "Website" });
    expect(await stored()).toEqual(before);
  });

  it("still requires project:share to change visibility alone", async () => {
    const { put, stored } = await fixture({ project: ["read", "update"] });

    expect((await put({ isPublic: true })).status).toBe(403);
    expect((await stored())?.isPublic).toBe(false);

    // Without isPublic the share check does not apply.
    expect((await put({ timeTrackingEnabled: true })).status).toBe(200);
  });

  it("still rejects a key another project uses", async () => {
    const { put, workspaceId } = await fixture({
      project: ["read", "update"],
    });
    await createProjectFixture({
      workspaceId,
      name: "Kanban",
      slug: "KAN",
    });

    expect((await put({ slug: "KAN" })).status).toBe(409);
    expect((await put({ slug: "WWW" })).status).toBe(200);
  });
});
