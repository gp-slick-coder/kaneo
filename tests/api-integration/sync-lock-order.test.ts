import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { handleGiteaIssueOpened } from "../../apps/api/src/plugins/gitea/webhooks/issue-opened";
import { withIntegrationTask } from "../../apps/api/src/plugins/github/services/integration-task-scope";
import { handleIssueOpened } from "../../apps/api/src/plugins/github/webhooks/issue-opened";
import { handleGitlabIssueOpened } from "../../apps/api/src/plugins/gitlab/webhooks/issue-opened";
import moveTask from "../../apps/api/src/task/controllers/move-task";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
  insertFixture,
} from "./helpers/fixtures";

// Runs once, right after the next transaction got a project's position lock.
const afterPositionLock = vi.hoisted(() => ({
  next: undefined as (() => Promise<void>) | undefined,
}));
vi.mock(
  "../../apps/api/src/task/controllers/lock-project-positions",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../apps/api/src/task/controllers/lock-project-positions")
      >();
    return {
      ...actual,
      lockProjectPositions: async (
        ...args: Parameters<typeof actual.lockProjectPositions>
      ) => {
        const pause = afterPositionLock.next;
        afterPositionLock.next = undefined;
        await actual.lockProjectPositions(...args);
        await pause?.();
      },
    };
  },
);
vi.mock("../../apps/api/src/plugins/github/utils/github-app", () => ({
  getGithubApp: () => ({
    getInstallationOctokit: async () => ({
      rest: { issues: { createComment: async () => ({}) } },
    }),
  }),
}));
vi.mock("../../apps/api/src/plugins/gitea/utils/gitea-api", () => ({
  createGiteaClient: () => ({ createIssueComment: async () => ({}) }),
}));
vi.mock("../../apps/api/src/plugins/gitlab/utils/gitlab-api", () => ({
  createGitlabClient: () => ({ createIssueNote: async () => ({}) }),
}));
vi.mock("../../apps/api/src/events", () => ({
  publishEvent: vi.fn(),
  subscribeToEvent: vi.fn(),
}));

beforeEach(async () => {
  await resetTestDatabase();
  afterPositionLock.next = undefined;
});

async function setup(type: "github" | "gitea" | "gitlab") {
  const { workspace, user } = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  const baseUrl =
    type === "github" ? "https://github.com" : `https://${type}.example`;
  const integration = await insertFixture(schema.integrationTable, {
    projectId: project.id,
    type,
    isActive: true,
    config: JSON.stringify({
      baseUrl,
      repositoryOwner: "team",
      repositoryName: "repo",
      repositoryId: 1,
      installationId: 2,
      accessToken: "test-only",
      projectPath: "team/repo",
      verifiedGithubAccountId: "3",
      verifiedByUserId: user.id,
    }),
  });
  const task = await insertFixture(schema.taskTable, {
    title: "Already there",
    // Above the numbers the project hands out next.
    number: 50,
    projectId: project.id,
    columnId: columns.todo.id,
    status: "to-do",
  });
  return { workspace, user, project, integration, task, baseUrl };
}

// Holds a sync callback between its project lock and its integration lock until
// `other` waits for a lock, so opposite lock orders deadlock every time.
async function runBesideCallback(
  taskId: string,
  integration: { id: string; projectId: string },
  other: () => Promise<unknown>,
) {
  let running: Promise<unknown> | undefined;
  afterPositionLock.next = async () => {
    running = other();
    running.catch(() => {});
    await vi.waitFor(
      async () => {
        const { rows } = await db.execute(
          sql`select 1 from pg_stat_activity
            where datname = current_database() and wait_event_type = 'Lock'`,
        );
        expect(rows.length).toBeGreaterThan(0);
      },
      { timeout: 5000 },
    );
  };
  await expect(
    withIntegrationTask(taskId, integration, async () => "applied"),
  ).resolves.toBe("applied");
  await running;
}

const openIssue = {
  github: (baseUrl: string) =>
    handleIssueOpened({
      action: "opened",
      issue: {
        number: 99,
        title: "Incoming",
        body: null,
        html_url: `${baseUrl}/team/repo/issues/99`,
        labels: [],
        user: { login: "author" },
      },
      installation: { id: 2 },
      repository: {
        id: 1,
        owner: { login: "team" },
        name: "repo",
        full_name: "team/repo",
      },
    }),
  gitea: (baseUrl: string) =>
    handleGiteaIssueOpened({
      action: "opened",
      issue: {
        number: 99,
        title: "Incoming",
        body: null,
        html_url: `${baseUrl}/team/repo/issues/99`,
        labels: [],
        user: { login: "author" },
      },
      repository: {
        owner: { login: "team" },
        name: "repo",
        html_url: `${baseUrl}/team/repo`,
      },
    }),
  gitlab: (baseUrl: string) =>
    handleGitlabIssueOpened({
      object_attributes: {
        iid: 99,
        title: "Incoming",
        description: null,
        url: `${baseUrl}/team/repo/-/issues/99`,
        action: "open",
        state: "opened",
      },
      labels: [],
      user: { username: "author" },
      project: {
        path_with_namespace: "team/repo",
        web_url: `${baseUrl}/team/repo`,
      },
    }),
};

describe("lock order beside a sync callback", () => {
  it.each(["github", "gitea", "gitlab"] as const)(
    "creates the task of an opened %s issue",
    async (type) => {
      const { project, integration, task, baseUrl } = await setup(type);

      await runBesideCallback(task.id, integration, () =>
        openIssue[type](baseUrl),
      );

      await expect(
        db.query.taskTable.findMany({
          where: eq(schema.taskTable.projectId, project.id),
        }),
      ).resolves.toHaveLength(2);
    },
  );

  it("moves a task into the synced project", async () => {
    const { workspace, user, project, integration, task } =
      await setup("github");
    const source = await createProjectFixture({ workspaceId: workspace.id });
    const moving = await insertFixture(schema.taskTable, {
      title: "Moving",
      number: 1,
      projectId: source.project.id,
      columnId: source.columns.todo.id,
      status: "to-do",
    });

    await runBesideCallback(task.id, integration, () =>
      moveTask({
        taskId: moving.id,
        currentUserId: user.id,
        destinationProjectId: project.id,
      }),
    );

    await expect(
      db.query.taskTable.findFirst({
        where: eq(schema.taskTable.id, moving.id),
      }),
    ).resolves.toMatchObject({ projectId: project.id });
  });
});
