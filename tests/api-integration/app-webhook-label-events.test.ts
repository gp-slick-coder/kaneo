import type { User } from "better-auth/types";
import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";
import { appWebhookDeliveryTable } from "../../apps/api/src/app-integration/schema";
import { APP_WEBHOOK_EVENTS } from "../../apps/api/src/app-integration/webhooks/events";
import { subscribeAppWebhookEvents } from "../../apps/api/src/app-integration/webhooks/subscribe-events";
import db, { schema } from "../../apps/api/src/database";
import { drainEventWork } from "../../apps/api/src/events/pending";
import { createApp } from "../../apps/api/src/index";
import { handleGiteaIssueLabeled } from "../../apps/api/src/plugins/gitea/webhooks/issue-labeled";
import { handleGiteaIssueOpened } from "../../apps/api/src/plugins/gitea/webhooks/issue-opened";
import { handleIssueLabeled } from "../../apps/api/src/plugins/github/webhooks/issue-labeled";
import { handleGitlabIssueUpdated } from "../../apps/api/src/plugins/gitlab/webhooks/issue-updated";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
  insertFixture,
} from "./helpers/fixtures";
import { bearer, connectApp } from "./helpers/oauth-app/connect-app";

const { app } = createApp();

beforeAll(() => {
  process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS = "true";
  subscribeAppWebhookEvents();
});

beforeEach(async () => {
  await resetTestDatabase();
});

async function setup() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const { project } = await createProjectFixture({ workspaceId: workspace.id });
  const { tokens } = await connectApp(app, user as User, workspace.id);
  const subscribe = async (events: readonly string[]) => {
    const response = await app.request("/api/app-webhook", {
      method: "POST",
      headers: {
        ...bearer(tokens.access_token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url: "http://127.0.0.1:9/hook", events }),
    });
    expect(response.status).toBe(201);
    return ((await response.json()) as { id: string }).id;
  };
  const labelsOnly = await subscribe(["task.labels_changed"]);
  await subscribe(
    APP_WEBHOOK_EVENTS.filter((event) => event !== "task.labels_changed"),
  );
  mockAuthenticatedSession(user as User);

  const task = (number: number) =>
    insertFixture(schema.taskTable, {
      projectId: project.id,
      // Far from the numbers the API hands out.
      number: 100 + number,
      title: `Task ${number}`,
      status: "to-do",
    });
  const label = (name: string, taskId?: string, workspaceLabelId?: string) =>
    insertFixture(schema.labelTable, {
      workspaceId: workspace.id,
      name,
      color: "#000000",
      taskId,
      workspaceLabelId,
    });
  const request = async (method: string, path: string, body?: unknown) => {
    const response = await app.request(`/api${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    expect(response.status, `${method} ${path}`).toBe(200);
    return (await response.json()) as { id: string };
  };
  // The label events queued since the last call, as [taskId, actorId].
  const reported = async () => {
    await drainEventWork();
    const rows = await db.select().from(appWebhookDeliveryTable);
    await db.delete(appWebhookDeliveryTable);
    const changes = rows.filter((row) => row.event === "task.labels_changed");
    // The subscription without the event never gets one.
    for (const row of changes) expect(row.subscriptionId).toBe(labelsOnly);
    return changes
      .map((row) => {
        const payload = row.payload as {
          projectId: string;
          taskId: string;
          actorId: string | null;
          data: { task?: { id: string } };
        };
        expect(payload.projectId).toBe(project.id);
        expect(payload.data.task?.id).toBe(payload.taskId);
        return [payload.taskId, payload.actorId];
      })
      .sort();
  };
  const by = (actorId: string | null, ...tasks: { id: string }[]) =>
    tasks.map(({ id }) => [id, actorId]).sort();

  return { user, workspace, project, task, label, request, reported, by };
}

describe("API integration: app webhook task.labels_changed", () => {
  it("reports labels added, removed, created and moved", async () => {
    const { user, workspace, task, label, request, reported, by } =
      await setup();
    const first = await task(1);
    const second = await task(2);
    const definition = await label("agent:auto-merge");

    const attached = await request("PUT", `/label/${definition.id}/task`, {
      taskId: first.id,
    });
    expect(await reported()).toEqual(by(user.id, first));

    // Moving a task's label changes both tasks.
    await request("PUT", `/label/${attached.id}/task`, { taskId: second.id });
    expect(await reported()).toEqual(by(user.id, first, second));

    const moved = await db.query.labelTable.findFirst({
      where: (row, { eq }) => eq(row.taskId, second.id),
    });
    await request("DELETE", `/label/${moved!.id}/task`);
    expect(await reported()).toEqual(by(user.id, second));

    await request("POST", "/label", {
      name: "agent:no-merge",
      color: "#000000",
      workspaceId: workspace.id,
      taskId: first.id,
    });
    expect(await reported()).toEqual(by(user.id, first));
  });

  it("reports labels added and removed in a bulk edit", async () => {
    const { user, task, label, request, reported, by } = await setup();
    const first = await task(1);
    const second = await task(2);
    const definition = await label("agent:auto-merge");

    for (const operation of ["addLabel", "removeLabel"]) {
      await request("PATCH", "/task/bulk", {
        taskIds: [first.id, second.id],
        operation,
        value: definition.id,
      });
      expect(await reported()).toEqual(by(user.id, first, second));
    }
  });

  it("reports renamed labels to every task that has them", async () => {
    const { user, task, label, request, reported, by } = await setup();
    const first = await task(1);
    const second = await task(2);
    await task(3);
    const definition = await label("agent:auto-merge");
    await label(definition.name, first.id, definition.id);
    await label(definition.name, second.id, definition.id);

    await request("PUT", `/label/${definition.id}`, {
      name: "agent:no-merge",
      color: "#000000",
    });
    expect(await reported()).toEqual(by(user.id, first, second));

    const own = await label("own", first.id);
    await request("PUT", `/label/${own.id}`, {
      name: "renamed",
      color: "#000000",
    });
    expect(await reported()).toEqual(by(user.id, first));
  });

  it("reports deleted labels to every task that had them", async () => {
    const { user, task, label, request, reported, by } = await setup();
    const first = await task(1);
    const second = await task(2);
    const definition = await label("agent:auto-merge");
    await label(definition.name, first.id, definition.id);
    await label(definition.name, second.id, definition.id);

    await request("DELETE", `/label/${definition.id}`);
    expect(await reported()).toEqual(by(user.id, first, second));

    const own = await label("own", first.id);
    await request("DELETE", `/label/${own.id}`);
    expect(await reported()).toEqual(by(user.id, first));
  });

  it("reports the labels of a duplicated task", async () => {
    const { user, task, label, request, reported, by } = await setup();
    const source = await task(1);
    await label("agent:auto-merge", source.id);

    const copy = await request("POST", `/task/duplicate/${source.id}`, {});
    expect(await reported()).toEqual(by(user.id, copy));

    await request("POST", `/task/duplicate/${(await task(7)).id}`, {});
    expect(await reported()).toEqual([]);
  });

  it("reports labels arriving through the GitHub, GitLab and Gitea sync", async () => {
    const { user, project, task, reported, by } = await setup();
    const repository = {
      repositoryOwner: "team",
      repositoryName: "repo",
      commentTaskLinkOnGiteaIssue: false,
    };
    const configs = {
      github: {
        ...repository,
        installationId: 1,
        repositoryId: 2,
        verifiedGithubAccountId: "3",
        verifiedByUserId: user.id,
      },
      gitea: {
        ...repository,
        baseUrl: "https://git.example",
        accessToken: "fake-test-token",
      },
      gitlab: {
        baseUrl: "https://gitlab.example",
        projectPath: "group/project",
        accessToken: "fake-test-token",
      },
    };
    const linked = async (type: keyof typeof configs, number: number) => {
      const row = await task(number);
      const integration = await insertFixture(schema.integrationTable, {
        projectId: project.id,
        type,
        isActive: true,
        config: JSON.stringify(configs[type]),
      });
      await insertFixture(schema.externalLinkTable, {
        taskId: row.id,
        integrationId: integration.id,
        resourceType: "issue",
        externalId: "1",
        url: "https://git.example/team/repo/issues/1",
        metadata: "{}",
      });
      return row;
    };
    const githubTask = await linked("github", 1);
    const giteaTask = await linked("gitea", 2);
    const gitlabTask = await linked("gitlab", 3);
    const added = { name: "agent:auto-merge", color: "6B7280" };
    const giteaRepository = {
      name: "repo",
      owner: { login: "team" },
      html_url: "https://git.example/team/repo",
    };

    await handleIssueLabeled({
      action: "labeled",
      installation: { id: 1 },
      repository: { id: 2, owner: { login: "team" }, name: "repo" },
      issue: { number: 1, labels: [added] },
      label: added,
    });
    expect(await reported()).toEqual(by(null, githubTask));

    await handleGiteaIssueLabeled({
      action: "labeled",
      repository: giteaRepository,
      issue: { number: 1, labels: [added] },
      label: added,
    });
    expect(await reported()).toEqual(by(null, giteaTask));

    await handleGitlabIssueUpdated({
      object_attributes: {
        iid: 1,
        title: "Task 3",
        description: null,
        url: "https://gitlab.example/group/project/-/issues/1",
        action: "update",
      },
      changes: { labels: { previous: [], current: [{ title: added.name }] } },
      project: {
        name: "project",
        web_url: "https://gitlab.example/group/project",
        path_with_namespace: "group/project",
      },
    });
    expect(await reported()).toEqual(by(null, gitlabTask));

    // A new issue becomes a task that has its labels from the start.
    await handleGiteaIssueOpened({
      action: "opened",
      repository: giteaRepository,
      issue: {
        number: 9,
        title: "Labelled issue",
        body: null,
        html_url: "https://git.example/team/repo/issues/9",
        labels: [added],
        user: { login: "someone" },
      },
    });
    const created = await db.query.taskTable.findFirst({
      where: (row, { eq }) => eq(row.title, "Labelled issue"),
    });
    expect(await reported()).toEqual(by(null, created!));
  });
});
