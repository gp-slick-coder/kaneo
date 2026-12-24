import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { importGiteaIssues } from "../../apps/api/src/gitea-integration/controllers/import-gitea-issues";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const repositoryUrl = "https://gitea.example/owner/repo";
// Gitea's default cap, applied no matter how many items a client asks for.
const SERVER_PAGE_SIZE = 50;

const remote = vi.hoisted(() => ({
  issues: [] as unknown[],
  pulls: [] as unknown[],
  comments: [] as unknown[],
}));

function serverPage(items: unknown[], page: number) {
  return items.slice((page - 1) * SERVER_PAGE_SIZE, page * SERVER_PAGE_SIZE);
}

vi.mock("../../apps/api/src/events", () => ({
  publishEvent: vi.fn(async () => undefined),
}));
vi.mock("../../apps/api/src/plugins/gitea/utils/gitea-api", () => ({
  createGiteaClient: () => ({
    listIssues: async (_owner: string, _repo: string, page: number) =>
      serverPage(remote.issues, page),
    listPulls: async (_owner: string, _repo: string, page: number) =>
      serverPage(remote.pulls, page),
    // Gitea has no paging here: every page holds all comments.
    listIssueComments: async (
      _owner: string,
      _repo: string,
      _index: number,
      page: number,
    ) => {
      if (page > 5) throw new Error("Import keeps requesting comments");
      return remote.comments;
    },
  }),
}));

function issue(number: number) {
  return {
    number,
    title: `Issue ${number}`,
    body: "",
    state: "open",
    labels: [],
    html_url: `${repositoryUrl}/issues/${number}`,
  };
}

beforeEach(async () => {
  await resetTestDatabase();
  remote.issues = [];
  remote.pulls = [];
  remote.comments = [];
});

async function setup() {
  const { workspace } = await createWorkspaceMember();
  const { project } = await createProjectFixture({ workspaceId: workspace.id });
  await db.insert(schema.integrationTable).values({
    projectId: project.id,
    type: "gitea",
    config: JSON.stringify({
      baseUrl: "https://gitea.example",
      accessToken: "fake-local-token",
      repositoryOwner: "owner",
      repositoryName: "repo",
    }),
  });
  return project;
}

it("imports issues and pull requests beyond the server's page size", async () => {
  const project = await setup();
  remote.issues = Array.from({ length: 53 }, (_, index) => issue(index + 1));
  remote.pulls = Array.from({ length: 53 }, (_, index) => ({
    number: 101 + index,
    title: `Change ${index + 1}`,
    body: `Fixes #${index + 1}`,
    state: "open",
    html_url: `${repositoryUrl}/pulls/${101 + index}`,
    head: { ref: `change-${index + 1}` },
  }));

  expect(await importGiteaIssues(project.id)).toEqual({
    imported: 53,
    updated: 0,
    skipped: 0,
  });
  expect(
    await db
      .select({ id: schema.externalLinkTable.id })
      .from(schema.externalLinkTable)
      .where(eq(schema.externalLinkTable.resourceType, "pull_request")),
  ).toHaveLength(53);
});

it("imports an issue with 100 comments once when the server ignores the page", async () => {
  const project = await setup();
  remote.issues = [issue(1)];
  remote.comments = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
    body: `Comment ${index + 1}`,
    html_url: `${repositoryUrl}/issues/1#issuecomment-${index + 1}`,
    user: { login: "author" },
  }));

  expect(await importGiteaIssues(project.id)).toEqual({
    imported: 1,
    updated: 0,
    skipped: 0,
  });
  expect(
    await db
      .select({ id: schema.activityTable.id })
      .from(schema.activityTable)
      .where(eq(schema.activityTable.type, "comment")),
  ).toHaveLength(100);
});
