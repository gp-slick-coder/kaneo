import type { User } from "better-auth/types";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  appWebhookSubscriptionTable,
  oauthAppGrantTable,
} from "../../apps/api/src/app-integration/schema";
import db from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { createWorkspaceMember } from "./helpers/fixtures";
import { bearer, connectApp } from "./helpers/oauth-app/connect-app";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";

const { app } = createApp();

beforeEach(async () => {
  await resetTestDatabase();
});

async function grantIds(userId: string) {
  const rows = await db
    .select({ id: oauthAppGrantTable.id })
    .from(oauthAppGrantTable)
    .where(eq(oauthAppGrantTable.userId, userId));
  return rows.map((row) => row.id);
}

describe("API integration: OAuth app connections", () => {
  it("lists and disconnects the user's own apps", async () => {
    const { user, workspace } = await createWorkspaceMember({
      workspaceName: "Acme",
    });
    const { tokens } = await connectApp(app, user as User, workspace.id);
    const other = await createWorkspaceMember();
    await connectApp(app, other.user as User, other.workspace.id);

    mockAuthenticatedSession(user as User);
    const list = await app.request("/api/oauth/grants");
    expect(list.status).toBe(200);
    const connections = (await list.json()) as Array<{ id: string }>;
    expect(connections).toEqual([
      expect.objectContaining({
        client: expect.objectContaining({ name: "Light Factory" }),
        workspace: expect.objectContaining({ id: workspace.id, name: "Acme" }),
        scopes: expect.arrayContaining(["tasks:read"]),
      }),
    ]);

    const [otherGrant] = await grantIds(other.user.id);
    const foreign = await app.request(`/api/oauth/grants/${otherGrant}`, {
      method: "DELETE",
    });
    expect(foreign.status).toBe(404);
    expect(await grantIds(other.user.id)).toHaveLength(1);

    const removed = await app.request(
      `/api/oauth/grants/${connections[0]?.id}`,
      { method: "DELETE" },
    );
    expect(removed.status).toBe(204);
    expect(await grantIds(user.id)).toHaveLength(0);

    const after = await app.request("/api/oauth/connection", {
      headers: bearer(tokens.access_token),
    });
    expect(after.status).toBe(401);
  });

  it("refuses app tokens", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { tokens } = await connectApp(app, user as User, workspace.id);
    const headers = bearer(tokens.access_token);

    const own = await app.request("/api/oauth/grants", { headers });
    expect(own.status).toBe(403);
    const admin = await app.request(
      `/api/workspace/${workspace.id}/app-connections`,
      { headers },
    );
    expect(admin.status).toBe(403);
  });

  it("lets workspace admins see and end every member's connection", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const admin = await addWorkspaceMember(workspace.id, "admin");
    await connectApp(
      app,
      user as User,
      workspace.id,
      "tasks:read webhooks:write",
    );
    const [grantId] = await grantIds(user.id);
    await db.insert(appWebhookSubscriptionTable).values({
      grantId: grantId ?? "",
      workspaceId: workspace.id,
      url: "https://hooks.example.com/kaneo",
      events: ["task.created"],
      secretSalt: "salt",
    });
    const elsewhere = await createWorkspaceMember();
    await connectApp(app, elsewhere.user as User, elsewhere.workspace.id);

    mockAuthenticatedSession(admin as User);
    const list = await app.request(
      `/api/workspace/${workspace.id}/app-connections`,
    );
    expect(list.status).toBe(200);
    const connections = (await list.json()) as Array<{ id: string }>;
    expect(connections).toEqual([
      expect.objectContaining({
        user: expect.objectContaining({ id: user.id, email: user.email }),
        scopes: ["tasks:read", "webhooks:write"],
      }),
    ]);

    const [foreignGrant] = await grantIds(elsewhere.user.id);
    const foreign = await app.request(
      `/api/workspace/${workspace.id}/app-connections/${foreignGrant}`,
      { method: "DELETE" },
    );
    expect(foreign.status).toBe(404);

    const removed = await app.request(
      `/api/workspace/${workspace.id}/app-connections/${connections[0]?.id}`,
      { method: "DELETE" },
    );
    expect(removed.status).toBe(204);
    expect(await grantIds(user.id)).toHaveLength(0);
    expect(await db.select().from(appWebhookSubscriptionTable)).toHaveLength(0);
  });

  it("hides the workspace overview from members without settings rights", async () => {
    const { user, workspace } = await createWorkspaceMember();
    await connectApp(app, user as User, workspace.id);
    const member = await addWorkspaceMember(workspace.id, "member");

    mockAuthenticatedSession(member as User);
    const list = await app.request(
      `/api/workspace/${workspace.id}/app-connections`,
    );
    expect(list.status).toBe(403);
    const [grant] = await grantIds(user.id);
    const remove = await app.request(
      `/api/workspace/${workspace.id}/app-connections/${grant}`,
      { method: "DELETE" },
    );
    expect(remove.status).toBe(403);
    expect(await grantIds(user.id)).toHaveLength(1);
  });
});
