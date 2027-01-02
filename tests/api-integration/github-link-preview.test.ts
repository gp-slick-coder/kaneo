import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { clearPreviewCache } from "../../apps/api/src/link-preview/preview-cache";
import { resetRateReserve } from "../../apps/api/src/link-preview/rate-reserve";
import { mockAnonymousSession, mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

const m = vi.hoisted(() => ({
  connected: vi.fn(),
  installation: vi.fn(),
  repository: vi.fn(),
  issue: vi.fn(),
  pull: vi.fn(),
}));
const octokit = {
  rest: {
    repos: { get: m.repository },
    issues: { get: m.issue },
    pulls: { get: m.pull },
  },
};
vi.mock("../../apps/api/src/plugins/github/utils/github-app", () => ({
  getVerifiedInstallationOctokit: m.connected,
  getGithubApp: () => ({ getInstallationOctokit: m.installation }),
}));

beforeEach(async () => {
  await resetTestDatabase();
  clearPreviewCache();
  resetRateReserve();
  vi.resetAllMocks();
  m.connected.mockResolvedValue(octokit);
  m.installation.mockResolvedValue(octokit);
  m.issue.mockResolvedValue({
    data: {
      title: "Merge finished pull requests automatically",
      state: "closed",
      created_at: "2027-01-01T10:00:00Z",
      user: { login: "agent", avatar_url: "https://example.com/agent.png" },
      pull_request: {},
    },
    headers: {},
  });
  m.pull.mockResolvedValue({
    data: {
      merged: true,
      state: "closed",
      draft: false,
      additions: 8549,
      deletions: 170,
      changed_files: 38,
    },
  });
});

const binding = {
  repositoryOwner: "Owner",
  repositoryName: "Repo",
  installationId: 10,
  repositoryId: 20,
  verifiedGithubAccountId: "30",
  verifiedByUserId: "verifier",
};

async function connect(
  projectId: string,
  config: Record<string, unknown> = binding,
) {
  await db.insert(schema.integrationTable).values({
    projectId,
    type: "github",
    config: JSON.stringify(config),
  });
}

async function fixture(config: Record<string, unknown> = binding) {
  const member = await createWorkspaceMember({ role: "member" });
  const { project } = await createProjectFixture({
    workspaceId: member.workspace.id,
  });
  await connect(project.id, config);
  mockAuthenticatedSession(member.user);
  return { ...member, project };
}

function preview(
  workspaceId: string,
  url = "https://github.com/owner/repo/pull/20",
) {
  const query = new URLSearchParams({ workspaceId, url });
  return createApp().app.request(`/api/link-preview/github?${query}`);
}

function publicRepository(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      private: false,
      visibility: "public",
      name: "Lib",
      owner: { login: "Other" },
      ...overrides,
    },
    headers: {},
  };
}

const otherUrl = "https://github.com/other/lib/pull/7";

describe("GitHub link preview", () => {
  it("describes a pull request of a connected repository and caches it", async () => {
    const { workspace } = await fixture();

    const response = await preview(workspace.id);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      kind: "pull_request",
      repository: "Owner/Repo",
      number: 20,
      title: "Merge finished pull requests automatically",
      state: "merged",
      author: { login: "agent", avatarUrl: "https://example.com/agent.png" },
      createdAt: "2027-01-01T10:00:00Z",
      changes: { additions: 8549, deletions: 170, files: 38 },
    });
    expect((await preview(workspace.id)).status).toBe(200);
    expect(m.issue).toHaveBeenCalledTimes(1);
    expect(m.installation).not.toHaveBeenCalled();
  });

  it("describes an issue without change counts", async () => {
    const { workspace } = await fixture();
    m.issue.mockResolvedValue({
      data: {
        title: "Bug",
        state: "open",
        created_at: "2027-01-01T10:00:00Z",
        user: null,
      },
      headers: {},
    });

    const response = await preview(
      workspace.id,
      "https://github.com/owner/repo/issues/3",
    );

    expect(await response.json()).toMatchObject({
      kind: "issue",
      state: "open",
      author: null,
      changes: null,
    });
    expect(m.pull).not.toHaveBeenCalled();
  });

  it("does not hand a cached answer to anyone without access", async () => {
    const owner = await fixture();
    expect((await preview(owner.workspace.id)).status).toBe(200);

    const { project: other } = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    await connect(other.id, {
      ...binding,
      repositoryName: "unrelated",
      repositoryId: 21,
    });
    const restricted = await addWorkspaceMember(owner.workspace.id);
    await restrictToProjects(owner.workspace.id, restricted.id, [other.id]);
    mockAuthenticatedSession(restricted);
    // The installation can read it, but its project is closed to this user.
    m.repository.mockResolvedValue(publicRepository({ private: true }));
    expect((await preview(owner.workspace.id)).status).toBe(404);
    expect(m.repository).toHaveBeenCalledTimes(1);

    const outsider = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(outsider.user);
    expect((await preview(owner.workspace.id)).status).toBe(404);
    expect((await preview(outsider.workspace.id)).status).toBe(404);

    mockAnonymousSession();
    expect((await preview(owner.workspace.id)).status).toBe(401);
    expect(m.issue).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["has not been verified", { ...binding, verifiedByUserId: undefined }],
    ["is unreadable", { repositoryOwner: "Owner" }],
  ])("ignores a connection that %s", async (_reason, config) => {
    const { workspace } = await fixture(config);

    expect((await preview(workspace.id)).status).toBe(404);
    expect((await preview(workspace.id, otherUrl)).status).toBe(404);
    expect(m.connected).not.toHaveBeenCalled();
    expect(m.installation).not.toHaveBeenCalled();
  });

  it("describes a public repository nobody connected", async () => {
    const { workspace } = await fixture();
    m.repository.mockResolvedValue(publicRepository());

    const response = await preview(workspace.id, otherUrl);

    expect(await response.json()).toMatchObject({
      repository: "Other/Lib",
      number: 7,
    });
    expect(m.installation).toHaveBeenCalledWith(10);
    expect(m.connected).not.toHaveBeenCalled();
  });

  it.each([
    ["private", { private: true, visibility: "private" }],
    ["internal", { private: false, visibility: "internal" }],
  ])("never reads a %s repository nobody connected", async (_name, repo) => {
    const { workspace } = await fixture();
    m.repository.mockResolvedValue(publicRepository(repo));

    expect((await preview(workspace.id, otherUrl)).status).toBe(404);
    expect(m.issue).not.toHaveBeenCalled();
  });

  it("stops asking GitHub while the rate limit is reserved for sync", async () => {
    const { workspace } = await fixture();
    m.issue.mockResolvedValue({
      data: { title: "Bug", state: "open", created_at: "", user: null },
      headers: {
        "x-ratelimit-remaining": "10",
        "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 600),
      },
    });
    const url = "https://github.com/owner/repo/issues/";

    expect((await preview(workspace.id, `${url}1`)).status).toBe(200);
    expect((await preview(workspace.id, `${url}2`)).status).toBe(404);
    expect(m.issue).toHaveBeenCalledTimes(1);
  });

  const limitSpent = () => ({
    "x-ratelimit-remaining": "10",
    "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 600),
  });
  const failure = (status: number, url = "", headers = {}) =>
    Object.assign(new Error("GitHub error"), {
      status,
      request: { url },
      response: { headers },
    });

  it.each([
    ["the item", () => m.issue],
    ["the verification", () => m.connected],
  ])(
    "reserves the rate limit when %s fails on a connected repository",
    async (_name, call) => {
      const { workspace } = await fixture();
      call().mockRejectedValue(failure(404, "", limitSpent()));
      const url = "https://github.com/owner/repo/issues/";

      expect((await preview(workspace.id, `${url}1`)).status).toBe(404);
      expect((await preview(workspace.id, `${url}2`)).status).toBe(404);
      expect(call()).toHaveBeenCalledTimes(1);
    },
  );

  it("reserves the rate limit when a public repository is not found", async () => {
    const { workspace } = await fixture();
    m.repository.mockRejectedValue(failure(404, "", limitSpent()));

    expect((await preview(workspace.id, otherUrl)).status).toBe(404);
    expect((await preview(workspace.id, `${otherUrl}1`)).status).toBe(404);
    expect(m.repository).toHaveBeenCalledTimes(1);
  });

  it("remembers that a public item does not exist", async () => {
    const { workspace } = await fixture();
    m.repository.mockRejectedValue(failure(404));

    expect((await preview(workspace.id, otherUrl)).status).toBe(404);
    expect((await preview(workspace.id, otherUrl)).status).toBe(404);
    expect(m.repository).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "was removed",
      failure(404, "https://api.github.com/app/installations/10/access_tokens"),
    ],
    ["is refused", failure(403)],
  ])(
    "does not cache a public miss when the installation %s",
    async (_name, error) => {
      const first = await fixture();
      m.repository.mockRejectedValueOnce(error);
      m.repository.mockResolvedValue(publicRepository());
      expect((await preview(first.workspace.id, otherUrl)).status).toBe(404);

      const second = await fixture({ ...binding, installationId: 11 });
      expect((await preview(second.workspace.id, otherUrl)).status).toBe(200);
    },
  );

  it("does not cache a public miss while its installation is paused", async () => {
    const first = await fixture();
    m.issue.mockResolvedValueOnce({
      data: { title: "Bug", state: "open", created_at: "", user: null },
      headers: limitSpent(),
    });
    expect(
      (
        await preview(
          first.workspace.id,
          "https://github.com/owner/repo/issues/1",
        )
      ).status,
    ).toBe(200);
    expect((await preview(first.workspace.id, otherUrl)).status).toBe(404);
    expect(m.repository).not.toHaveBeenCalled();

    const second = await fixture({ ...binding, installationId: 11 });
    m.repository.mockResolvedValue(publicRepository());
    expect((await preview(second.workspace.id, otherUrl)).status).toBe(200);
  });

  it("rejects other URLs", async () => {
    const { workspace } = await fixture();

    for (const url of [
      "https://example.com/owner/repo/pull/20",
      "https://github.com/owner/repo",
      "not a url",
    ]) {
      expect((await preview(workspace.id, url)).status).toBe(400);
    }
    expect(m.connected).not.toHaveBeenCalled();
  });
});
