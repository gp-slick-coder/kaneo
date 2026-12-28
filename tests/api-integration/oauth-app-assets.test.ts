import { randomUUID } from "node:crypto";
import type { User } from "better-auth/types";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAnonymousSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { bearer, connectApp } from "./helpers/oauth-app/connect-app";

vi.mock("../../apps/api/src/storage/s3", async (original) => ({
  ...(await original<object>()),
  getPrivateObject: async () => ({
    body: new Uint8Array([1, 2, 3]),
    contentType: "image/png",
    contentLength: 3,
  }),
}));

const { app } = createApp();

beforeEach(async () => {
  await resetTestDatabase();
});

async function privateAsset(workspaceId: string, userId: string) {
  const { project } = await createProjectFixture({ workspaceId });
  const [asset] = await db
    .insert(schema.assetTable)
    .values({
      workspaceId,
      projectId: project.id,
      objectKey: randomUUID(),
      filename: "screenshot.png",
      mimeType: "image/png",
      size: 3,
      surface: "description",
      createdBy: userId,
    })
    .returning();
  return `/api/asset/${asset!.id}`;
}

describe("API integration: OAuth app assets", () => {
  it("downloads images of the approved workspace with tasks:read", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const url = await privateAsset(workspace.id, user.id);
    const { tokens } = await connectApp(
      app,
      user as User,
      workspace.id,
      "tasks:read",
    );
    mockAnonymousSession();

    const response = await app.request(url, {
      headers: bearer(tokens.access_token),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
  });

  it("answers HEAD like GET", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const url = await privateAsset(workspace.id, user.id);
    const { tokens } = await connectApp(
      app,
      user as User,
      workspace.id,
      "tasks:read",
    );
    mockAnonymousSession();
    const headers = bearer(tokens.access_token);

    for (const path of [url, "/api/oauth/connection"]) {
      const response = await app.request(path, { method: "HEAD", headers });
      expect(response.status, path).toBe(200);
    }
  });

  it("refuses other workspaces and tokens without tasks:read", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const other = await createWorkspaceMember();
    await db.insert(schema.workspaceUserTable).values({
      workspaceId: other.workspace.id,
      userId: user.id,
      role: "member",
      joinedAt: new Date(),
    });
    const url = await privateAsset(workspace.id, user.id);
    const foreignUrl = await privateAsset(other.workspace.id, user.id);
    const reader = await connectApp(
      app,
      user as User,
      workspace.id,
      "tasks:read",
    );
    const commenter = await connectApp(
      app,
      user as User,
      workspace.id,
      "comments:write",
    );
    mockAnonymousSession();

    const foreign = await app.request(foreignUrl, {
      headers: bearer(reader.tokens.access_token),
    });
    const unscoped = await app.request(url, {
      headers: bearer(commenter.tokens.access_token),
    });

    expect(foreign.status).toBe(404);
    expect(unscoped.status).toBe(403);
  });
});
