import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { importGiteaIssues } from "../../apps/api/src/gitea-integration/controllers/import-gitea-issues";
import { importIssues } from "../../apps/api/src/github-integration/controllers/import-issues";
import { importGitlabIssues } from "../../apps/api/src/gitlab-integration/controllers/import-gitlab-issues";
import { handleGiteaIssueOpened } from "../../apps/api/src/plugins/gitea/webhooks/issue-opened";
import { handleIssueOpened } from "../../apps/api/src/plugins/github/webhooks/issue-opened";
import { handleGitlabIssueOpened } from "../../apps/api/src/plugins/gitlab/webhooks/issue-opened";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const page = { hasNextPage: false, endCursor: null };
const none = { totalCount: 0, pageInfo: page, nodes: [] };
const imported = [1, 2, 3];
// The labels the providers report for every listed issue.
const issueLabels = vi.hoisted(() => ({
  names: [] as { name: string; color: string }[],
}));

vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: vi.fn(async () => undefined),
}));
vi.mock("../../apps/api/src/plugins/github/utils/github-app", () => ({
  getGithubApp: () => ({
    getInstallationOctokit: async () => ({
      rest: { issues: { createComment: async () => ({}) } },
    }),
  }),
  getVerifiedInstallationOctokit: async () => ({
    // GitHub imports read one issue per page.
    graphql: async (query: string, { cursor }: { cursor?: string | null }) => ({
      repository: {
        databaseId: 2,
        ...(query.includes("query ImportIssues(")
          ? {
              issues: {
                totalCount: imported.length,
                pageInfo: {
                  hasNextPage: Number(cursor ?? 0) + 1 < imported.length,
                  endCursor: String(Number(cursor ?? 0) + 1),
                },
                nodes: imported
                  .slice(Number(cursor ?? 0))
                  .slice(0, 1)
                  .map((number) => ({
                    number,
                    title: `Issue ${number}`,
                    body: "",
                    url: `https://github.com/example/repo/issues/${number}`,
                    state: "OPEN",
                    createdAt: "2020-01-01T00:00:00Z",
                    author: null,
                    labels: {
                      totalCount: issueLabels.names.length,
                      pageInfo: page,
                      nodes: issueLabels.names,
                    },
                    comments: none,
                  })),
              },
            }
          : { pullRequests: none }),
      },
    }),
  }),
}));
vi.mock("../../apps/api/src/plugins/gitlab/utils/gitlab-api", () => ({
  createGitlabClient: () => ({
    listIssues: async () =>
      imported.map((iid) => ({
        iid,
        title: `Issue ${iid}`,
        description: "",
        state: "opened",
        labels: issueLabels.names.map((label) => label.name),
        web_url: `https://gitlab.example/example/repo/-/issues/${iid}`,
      })),
    listMergeRequests: async () => [],
    listIssueNotes: async () => [],
    createIssueNote: async () => ({ id: 1 }),
  }),
}));
vi.mock("../../apps/api/src/plugins/gitea/utils/gitea-api", () => ({
  createGiteaClient: () => ({
    // Gitea lists the newest issue first.
    listIssues: async () =>
      imported.toReversed().map((number) => ({
        number,
        title: `Issue ${number}`,
        body: "",
        state: "open",
        labels: issueLabels.names,
        html_url: `https://gitea.example/example/repo/issues/${number}`,
      })),
    listPulls: async () => [],
    listIssueComments: async () => [],
    createIssueComment: async () => ({}),
  }),
}));

const repository = {
  id: 2,
  owner: { login: "example" },
  name: "repo",
  full_name: "example/repo",
};
const providers = [
  {
    type: "github",
    config: {
      repositoryOwner: "example",
      repositoryName: "repo",
      installationId: 1,
      repositoryId: 2,
      verifiedGithubAccountId: "3",
    },
    runImport: importIssues,
    open: (number: number, state: string) =>
      handleIssueOpened({
        action: "opened",
        issue: {
          number,
          title: `Issue ${number}`,
          state,
          body: "",
          html_url: `https://github.com/example/repo/issues/${number}`,
          labels: [],
          user: { login: "octocat" },
        },
        installation: { id: 1 },
        repository,
      }),
  },
  {
    type: "gitlab",
    config: {
      baseUrl: "https://gitlab.example",
      projectPath: "example/repo",
      accessToken: "fake-local-token",
    },
    runImport: importGitlabIssues,
    open: (iid: number, state: string) =>
      handleGitlabIssueOpened({
        user: { username: "octocat" },
        object_attributes: {
          iid,
          title: `Issue ${iid}`,
          state,
          description: "",
          url: `https://gitlab.example/example/repo/-/issues/${iid}`,
          action: "open",
        },
        labels: [],
        project: {
          name: "repo",
          web_url: "https://gitlab.example/example/repo",
          path_with_namespace: "example/repo",
        },
      } as Parameters<typeof handleGitlabIssueOpened>[0]),
  },
  {
    type: "gitea",
    config: {
      baseUrl: "https://gitea.example",
      repositoryOwner: "example",
      repositoryName: "repo",
      accessToken: "fake-local-token",
    },
    runImport: importGiteaIssues,
    open: (number: number, state: string) =>
      handleGiteaIssueOpened({
        action: "opened",
        issue: {
          number,
          title: `Issue ${number}`,
          state,
          body: "",
          html_url: `https://gitea.example/example/repo/issues/${number}`,
          labels: [],
          user: { login: "octocat" },
        },
        repository: {
          ...repository,
          html_url: "https://gitea.example/example/repo",
        },
      }),
  },
];

beforeEach(async () => {
  issueLabels.names = [];
  await resetTestDatabase();
});

async function setup({ type, config }: (typeof providers)[number]) {
  const { user, workspace } = await createWorkspaceMember();
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  await db.insert(schema.integrationTable).values({
    projectId: project.id,
    type,
    isActive: true,
    config: JSON.stringify({ ...config, verifiedByUserId: user.id }),
  });
  await db.insert(schema.taskTable).values(
    [columns.todo, columns.done].map((column, index) => ({
      projectId: project.id,
      title: "Placed",
      number: index + 1,
      status: column.slug,
      columnId: column.id,
      position: 2000,
    })),
  );
  await db
    .update(schema.projectTable)
    .set({ lastTaskNumber: 2 })
    .where(eq(schema.projectTable.id, project.id));
  return project.id;
}

async function order(projectId: string, status: string) {
  const tasks = await db.query.taskTable.findMany({
    where: (task, { and }) =>
      and(eq(task.projectId, projectId), eq(task.status, status)),
    orderBy: (task) => [asc(task.position), asc(task.id)],
  });
  expect(new Set(tasks.map((task) => task.position)).size).toBe(tasks.length);
  return tasks.map((task) => task.title);
}

describe.each(providers)("$type issue placement", (provider) => {
  it("appends imported and then newly opened issues in arrival order", async () => {
    const projectId = await setup(provider);
    expect(await provider.runImport(projectId)).toMatchObject({ imported: 3 });
    await provider.open(4, "open");
    await provider.open(5, "open");
    expect(await order(projectId, "to-do")).toEqual([
      "Placed",
      "Issue 1",
      "Issue 2",
      "Issue 3",
      "Issue 4",
      "Issue 5",
    ]);
  });

  it("puts a linked task at the top when an import changes its status", async () => {
    const projectId = await setup(provider);
    await provider.runImport(projectId);
    issueLabels.names = [{ name: "status:done", color: "000000" }];
    await provider.runImport(projectId);
    // Each issue was moved after the one before, so the last is on top.
    expect(await order(projectId, "done")).toEqual([
      "Issue 3",
      "Issue 2",
      "Issue 1",
      "Placed",
    ]);
    await provider.runImport(projectId);
    expect(await order(projectId, "done")).toEqual([
      "Issue 3",
      "Issue 2",
      "Issue 1",
      "Placed",
    ]);
  });

  it("appends an already closed issue to the final column", async () => {
    const projectId = await setup(provider);
    await provider.open(4, "closed");
    expect(await order(projectId, "done")).toEqual(["Placed", "Issue 4"]);
    expect(await order(projectId, "to-do")).toEqual(["Placed"]);
  });
});
