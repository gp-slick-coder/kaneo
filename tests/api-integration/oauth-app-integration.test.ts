import { createHash, createHmac, randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { User } from "better-auth/types";
import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vite-plus/test";
import {
  appWebhookSubscriptionTable,
  oauthAppGrantTable,
  oauthAppTokenTable,
} from "../../apps/api/src/app-integration/schema";
import { appWebhookSecret } from "../../apps/api/src/app-integration/webhooks/signing";
import { sendAppWebhookDelivery } from "../../apps/api/src/app-integration/webhooks/send";
import { subscribeAppWebhookEvents } from "../../apps/api/src/app-integration/webhooks/subscribe-events";
import db, { schema } from "../../apps/api/src/database";
import { drainEventWork } from "../../apps/api/src/events/pending";
import { createApp } from "../../apps/api/src/index";
import { handleMemberRemoved } from "../../apps/api/src/workspace-members/handle-member-removed";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";

const { app } = createApp();
const redirectUri = "https://app.example.com/kaneo/callback";
const origin = "http://localhost:5173";

type Received = {
  headers: Record<string, string | string[] | undefined>;
  body: string;
};
const received: Received[] = [];
let receiver: Server;
let receiverUrl = "";

beforeAll(async () => {
  process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS = "true";
  subscribeAppWebhookEvents();
  receiver = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      received.push({ headers: req.headers, body });
      res.writeHead(204).end();
    });
  });
  await new Promise<void>((resolve) =>
    receiver.listen(0, "127.0.0.1", resolve),
  );
  receiverUrl = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/hook`;
});

afterAll(async () => {
  delete process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS;
  await new Promise((resolve) => receiver.close(resolve));
});

beforeEach(async () => {
  await resetTestDatabase();
  received.length = 0;
});

function form(params: Record<string, string>) {
  return new URLSearchParams(params).toString();
}

function basic(clientId: string, secret: string) {
  return `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(secret)}`).toString("base64")}`;
}

async function registerClient() {
  const response = await app.request("/api/oauth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_name: "Light Factory",
      redirect_uris: [redirectUri],
    }),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as {
    client_id: string;
    client_secret: string;
    token_endpoint_auth_method: string;
  };
}

async function connect(user: User, workspaceId: string, scope?: string) {
  const client = await registerClient();
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "xyz",
    ...(scope ? { scope } : {}),
  });
  const authorize = await app.request(`/api/oauth/authorize?${query}`);
  expect(authorize.status).toBe(302);
  const consent = new URL(authorize.headers.get("location") ?? "");
  expect(consent.pathname).toBe("/oauth/authorize");
  const requestId = consent.searchParams.get("request_id") ?? "";

  const details = await app.request(
    `/api/oauth/authorize/request/${requestId}`,
  );
  expect(await details.json()).toMatchObject({
    client_name: "Light Factory",
    redirect_uri: redirectUri,
  });

  mockAuthenticatedSession(user);
  const decision = await app.request(
    `/api/oauth/authorize/request/${requestId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ approved: true, workspaceId }),
    },
  );
  expect(decision.status).toBe(200);
  const back = new URL(
    ((await decision.json()) as { redirect: string }).redirect,
  );
  expect(back.searchParams.get("state")).toBe("xyz");
  const code = back.searchParams.get("code") ?? "";

  const token = await app.request("/api/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basic(client.client_id, client.client_secret),
    },
    body: form({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  expect(token.status).toBe(200);
  const tokens = (await token.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    scope: string;
    workspace: { id: string; name: string };
    user: { id: string };
  };
  return { client, tokens };
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("API integration: OAuth apps", () => {
  it("connects through consent and returns the user and workspace", async () => {
    const { user, workspace } = await createWorkspaceMember({
      workspaceName: "Acme",
    });
    const { tokens } = await connect(user as User, workspace.id);

    expect(tokens.access_token).toMatch(/^kaneo_at_/);
    expect(tokens.refresh_token).toMatch(/^kaneo_rt_/);
    expect(tokens.expires_in).toBe(3600);
    expect(tokens.workspace).toMatchObject({ id: workspace.id, name: "Acme" });
    expect(tokens.user.id).toBe(user.id);

    const connection = await app.request("/api/oauth/connection", {
      headers: bearer(tokens.access_token),
    });
    expect(connection.status).toBe(200);
    expect(await connection.json()).toMatchObject({
      workspace: { id: workspace.id },
      user: { id: user.id },
      client: { name: "Light Factory" },
    });
  });

  it("limits the token to the approved workspace, allowed routes and scopes", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const other = await createWorkspaceMember();
    await db.insert(schema.workspaceUserTable).values({
      workspaceId: other.workspace.id,
      userId: user.id,
      role: "member",
      joinedAt: new Date(),
    });
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const { project: otherProject } = await createProjectFixture({
      workspaceId: other.workspace.id,
    });
    const { tokens } = await connect(user as User, workspace.id, "tasks:read");
    const headers = bearer(tokens.access_token);

    const own = await app.request(`/api/project/${project.id}`, { headers });
    expect(own.status).toBe(200);
    const foreign = await app.request(`/api/project/${otherProject.id}`, {
      headers,
    });
    expect(foreign.status).toBe(404);
    const foreignWorkspace = await app.request(
      `/api/workspace/${other.workspace.id}`,
      { headers },
    );
    expect(foreignWorkspace.status).toBe(404);

    const sessions = await app.request("/api/user/sessions", { headers });
    expect(sessions.status).toBe(403);
    const write = await app.request(`/api/task/${project.id}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "x", status: "to-do", priority: "low" }),
    });
    expect(write.status).toBe(403);
    expect(await write.json()).toMatchObject({ code: "APP_SCOPE" });

    // Not a Better Auth session: account endpoints never see it.
    const session = await app.request("/api/auth/get-session", { headers });
    expect(await session.json()).toBeNull();
  });

  it("lists tasks assigned to the app's user changed since a time", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const base = {
      projectId: project.id,
      status: "to-do",
      priority: "low",
      position: 1,
      userId: user.id,
    };
    await db.insert(schema.taskTable).values([
      {
        ...base,
        number: 1,
        title: "Old",
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      },
      {
        ...base,
        number: 2,
        title: "New",
        updatedAt: new Date("2026-06-01T00:00:00Z"),
      },
    ]);
    const { tokens } = await connect(user as User, workspace.id, "tasks:read");
    const response = await app.request(
      `/api/task/assigned?workspaceId=${workspace.id}&updatedSince=2026-03-01T00:00:00Z`,
      { headers: bearer(tokens.access_token) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      tasks: Array<{ title: string }>;
      total: number;
    };
    expect(body.tasks.map((task) => task.title)).toEqual(["New"]);
    expect(body.total).toBe(1);
  });

  it("returns a task with its comments and activity in one request", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const [task] = await db
      .insert(schema.taskTable)
      .values({
        projectId: project.id,
        status: "to-do",
        priority: "low",
        position: 1,
        number: 1,
        title: "With history",
        userId: user.id,
      })
      .returning();
    await db.insert(schema.activityTable).values([
      {
        taskId: task.id,
        type: "comment",
        userId: user.id,
        content: "Please take this",
      },
      {
        taskId: task.id,
        type: "status_changed",
        userId: user.id,
        content: "changed the status",
      },
    ]);
    const { tokens } = await connect(user as User, workspace.id, "tasks:read");
    const headers = bearer(tokens.access_token);

    const plain = await app.request(`/api/task/${task.id}`, { headers });
    expect(plain.status).toBe(200);
    const plainBody = (await plain.json()) as Record<string, unknown>;
    expect(plainBody.comments).toBeUndefined();
    expect(plainBody.activities).toBeUndefined();

    const full = await app.request(
      `/api/task/${task.id}?include=comments,activity`,
      { headers },
    );
    expect(full.status).toBe(200);
    const body = (await full.json()) as {
      title: string;
      comments: Array<{ content: string }>;
      activities: Array<{ type: string }>;
    };
    expect(body.title).toBe("With history");
    expect(body.comments.map((comment) => comment.content)).toEqual([
      "Please take this",
    ]);
    expect(body.activities.map((activity) => activity.type).sort()).toEqual([
      "comment",
      "status_changed",
    ]);

    const unknown = await app.request(`/api/task/${task.id}?include=files`, {
      headers,
    });
    expect(unknown.status).toBe(400);
  });

  it("sends rate limit headers and refuses requests over the limit", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { tokens } = await connect(user as User, workspace.id);
    const headers = bearer(tokens.access_token);

    const first = await app.request("/api/oauth/connection", { headers });
    expect(first.status).toBe(200);
    expect(first.headers.get("X-RateLimit-Limit")).toBe("100");
    expect(first.headers.get("X-RateLimit-Remaining")).toBe("99");
    expect(Number(first.headers.get("X-RateLimit-Reset"))).toBeGreaterThan(
      Date.now() / 1000,
    );

    await db
      .update(oauthAppGrantTable)
      .set({ rateLimitCount: 100 })
      .where(eq(oauthAppGrantTable.userId, user.id));
    const limited = await app.request("/api/oauth/connection", { headers });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);

    await db
      .update(oauthAppGrantTable)
      .set({ rateLimitWindowStart: new Date(Date.now() - 61_000) })
      .where(eq(oauthAppGrantTable.userId, user.id));
    const nextWindow = await app.request("/api/oauth/connection", { headers });
    expect(nextWindow.status).toBe(200);
    expect(nextWindow.headers.get("X-RateLimit-Remaining")).toBe("99");
  });

  it("rotates refresh tokens and revokes the connection on late reuse", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { client, tokens } = await connect(user as User, workspace.id);
    const refresh = (refreshToken: string) =>
      app.request("/api/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form({
          grant_type: "refresh_token",
          refresh_token: refreshToken,
          client_id: client.client_id,
          client_secret: client.client_secret,
        }),
      });

    const first = await refresh(tokens.refresh_token);
    expect(first.status).toBe(200);
    const rotated = (await first.json()) as {
      access_token: string;
      refresh_token: string;
    };
    expect(rotated.refresh_token).not.toBe(tokens.refresh_token);

    // A retry right away (lost response) replaces the pair from the first use.
    const retry = await refresh(tokens.refresh_token);
    expect(retry.status).toBe(200);
    const retried = (await retry.json()) as { refresh_token: string };
    expect((await refresh(rotated.refresh_token)).status).toBe(400);

    // Much later reuse of a rotated token ends the whole connection.
    await db
      .update(oauthAppTokenTable)
      .set({ usedAt: new Date(Date.now() - 10 * 60 * 1000) })
      .where(eq(oauthAppTokenTable.kind, "refresh"));
    expect((await refresh(tokens.refresh_token)).status).toBe(400);
    expect((await refresh(retried.refresh_token)).status).toBe(400);
    expect(await db.select().from(oauthAppGrantTable)).toHaveLength(0);
  });

  it("rejects a confidential client without its secret", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { client, tokens } = await connect(user as User, workspace.id);
    const response = await app.request("/api/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form({
        grant_type: "refresh_token",
        refresh_token: tokens.refresh_token,
        client_id: client.client_id,
      }),
    });
    expect(response.status).toBe(401);
  });

  it("delivers signed workspace-wide webhooks and removes them on revoke", async () => {
    const { user: owner, workspace } = await createWorkspaceMember({
      role: "owner",
    });
    const agent = await addWorkspaceMember(workspace.id);
    const { client, tokens } = await connect(agent as User, workspace.id);
    const headers = {
      ...bearer(tokens.access_token),
      "Content-Type": "application/json",
    };

    const created = await app.request("/api/app-webhook", {
      method: "POST",
      headers,
      body: JSON.stringify({
        url: receiverUrl,
        events: ["task.assigned", "comment.created"],
      }),
    });
    expect(created.status).toBe(201);
    const subscription = (await created.json()) as {
      id: string;
      secret: string;
    };

    // A project created after subscribing is covered too.
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const [task] = await db
      .insert(schema.taskTable)
      .values({
        projectId: project.id,
        title: "Fix login",
        status: "to-do",
        priority: "low",
        position: 1,
      })
      .returning();

    mockAuthenticatedSession(owner as User);
    const assign = await app.request(`/api/task/assignee/${task.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: agent.id }),
    });
    expect(assign.status).toBe(200);
    await drainEventWork();
    expect(await sendAppWebhookDelivery()).toBe(true);

    expect(received).toHaveLength(1);
    const [delivery] = received;
    const payload = JSON.parse(delivery.body);
    expect(payload).toMatchObject({
      type: "task.assigned",
      workspaceId: workspace.id,
      projectId: project.id,
      taskId: task.id,
      actorId: owner.id,
      data: { assigneeId: agent.id, task: { title: "Fix login" } },
    });
    expect(delivery.headers["x-kaneo-delivery"]).toBe(payload.id);
    const timestamp = delivery.headers["x-kaneo-timestamp"];
    const expected = createHmac("sha256", subscription.secret)
      .update(`${timestamp}.${delivery.body}`)
      .digest("hex");
    expect(delivery.headers["x-kaneo-signature"]).toBe(
      `t=${timestamp},v1=${expected}`,
    );
    expect(subscription.secret).toBe(
      appWebhookSecret(
        subscription.id,
        (
          await db
            .select()
            .from(appWebhookSubscriptionTable)
            .where(eq(appWebhookSubscriptionTable.id, subscription.id))
        )[0]?.secretSalt ?? "",
      ),
    );

    const log = await app.request(
      `/api/app-webhook/${subscription.id}/deliveries`,
      { headers },
    );
    expect(await log.json()).toMatchObject([
      { event: "task.assigned", state: "succeeded", statusCode: 204 },
    ]);

    const revoke = await app.request("/api/oauth/revoke", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: basic(client.client_id, client.client_secret),
      },
      body: form({ token: tokens.refresh_token }),
    });
    expect(revoke.status).toBe(200);
    expect(await db.select().from(appWebhookSubscriptionTable)).toHaveLength(0);
    const after = await app.request("/api/oauth/connection", {
      headers: bearer(tokens.access_token),
    });
    expect(after.status).toBe(401);
  });

  it("refuses task routes outside the app allowlist even with every scope", async () => {
    const { user, workspace } = await createWorkspaceMember({
      role: "owner",
    });
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    const [task] = await db
      .insert(schema.taskTable)
      .values({
        projectId: project.id,
        status: "to-do",
        priority: "low",
        position: 1,
        number: 1,
        title: "Keep me",
        userId: user.id,
      })
      .returning();
    const { tokens } = await connect(user as User, workspace.id);
    const headers = bearer(tokens.access_token);

    const remove = await app.request(`/api/task/${task.id}`, {
      method: "DELETE",
      headers,
    });
    expect(remove.status).toBe(403);
    expect(await remove.json()).toMatchObject({ code: "APP_ROUTE" });

    // Would match the allowed POST /task/{projectId} by shape alone.
    const reorder = await app.request("/api/task/reorder", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(reorder.status).toBe(403);
    expect(await reorder.json()).toMatchObject({ code: "APP_ROUTE" });

    const status = await app.request(`/api/task/status/${task.id}`, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "done" }),
    });
    expect(status.status).toBe(200);
  });

  it("ends the connection when the member leaves the workspace", async () => {
    const { user, workspace } = await createWorkspaceMember();
    const { tokens } = await connect(user as User, workspace.id);

    await db
      .delete(schema.workspaceUserTable)
      .where(eq(schema.workspaceUserTable.userId, user.id));
    await handleMemberRemoved({
      workspaceId: workspace.id,
      userId: user.id,
      userRole: null,
    });
    expect(
      await db
        .select()
        .from(oauthAppGrantTable)
        .where(eq(oauthAppGrantTable.userId, user.id)),
    ).toHaveLength(0);

    await db.insert(schema.workspaceUserTable).values({
      workspaceId: workspace.id,
      userId: user.id,
      role: "member",
      joinedAt: new Date(),
    });
    const after = await app.request("/api/oauth/connection", {
      headers: bearer(tokens.access_token),
    });
    expect(after.status).toBe(401);
  });

  it("does not let a member connect an app to a workspace they are not in", async () => {
    const { user } = await createWorkspaceMember();
    const other = await createWorkspaceMember();
    const client = await registerClient();
    const query = new URLSearchParams({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: redirectUri,
      code_challenge: "a".repeat(43),
      code_challenge_method: "S256",
    });
    const authorize = await app.request(`/api/oauth/authorize?${query}`);
    const requestId =
      new URL(authorize.headers.get("location") ?? "").searchParams.get(
        "request_id",
      ) ?? "";
    mockAuthenticatedSession(user as User);
    const decision = await app.request(
      `/api/oauth/authorize/request/${requestId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({
          approved: true,
          workspaceId: other.workspace.id,
        }),
      },
    );
    expect(decision.status).toBe(404);
  });

  it("publishes discovery metadata", async () => {
    const response = await app.request(
      "/.well-known/oauth-authorization-server/api/oauth",
    );
    expect(await response.json()).toMatchObject({
      issuer: "http://localhost:1337/api/oauth",
      token_endpoint: "http://localhost:1337/api/oauth/token",
      revocation_endpoint: "http://localhost:1337/api/oauth/revoke",
      grant_types_supported: ["authorization_code", "refresh_token"],
    });
  });
});
