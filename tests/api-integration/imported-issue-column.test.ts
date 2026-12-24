import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import deleteColumn from "../../apps/api/src/column/controllers/delete-column";
import db, { schema } from "../../apps/api/src/database";
import { importGiteaIssues } from "../../apps/api/src/gitea-integration/controllers/import-gitea-issues";
import { importGitlabIssues } from "../../apps/api/src/gitlab-integration/controllers/import-gitlab-issues";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const remote = vi.hoisted(() => ({ labels: [] as string[] }));
vi.mock("../../apps/api/src/events", async (original) => ({
  ...(await original<object>()),
  publishEvent: vi.fn(async () => undefined),
}));
vi.mock("../../apps/api/src/plugins/gitlab/utils/gitlab-api", () => ({
  createGitlabClient: () => ({
    listIssues: async () => [
      {
        iid: 1,
        title: "Imported",
        description: "",
        state: "opened",
        labels: remote.labels,
        web_url: "https://gitlab.example/example/repo/-/issues/1",
      },
    ],
    listMergeRequests: async () => [],
    listIssueNotes: async () => [],
  }),
}));
vi.mock("../../apps/api/src/plugins/gitea/utils/gitea-api", () => ({
  createGiteaClient: () => ({
    listIssues: async () => [
      {
        number: 1,
        title: "Imported",
        body: "",
        state: "open",
        labels: remote.labels.map((name, id) => ({ id, name })),
        html_url: "https://gitea.example/example/repo/issues/1",
      },
    ],
    listPulls: async () => [],
    listIssueComments: async () => [],
  }),
}));

const providers = [
  {
    type: "gitlab",
    config: {
      baseUrl: "https://gitlab.example",
      projectPath: "example/repo",
      accessToken: "fake-local-token",
    },
    runImport: importGitlabIssues,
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
  },
];

beforeEach(async () => {
  await resetTestDatabase();
  remote.labels = [];
});

async function createProject() {
  const { workspace } = await createWorkspaceMember();
  return createProjectFixture({ workspaceId: workspace.id });
}

const storedTask = () => db.query.taskTable.findFirst();

describe.each(providers)(
  "$type import columns",
  ({ type, config, runImport }) => {
    async function setup() {
      const fixture = await createProject();
      await db.insert(schema.integrationTable).values({
        projectId: fixture.project.id,
        type,
        isActive: true,
        config: JSON.stringify(config),
      });
      return fixture;
    }

    it("puts an issue with an unknown status into an existing column", async () => {
      const { project, columns } = await setup();
      remote.labels = ["status:hidden"];
      expect(await runImport(project.id)).toMatchObject({ imported: 1 });
      expect(await storedTask()).toMatchObject({
        status: "to-do",
        columnId: columns.todo.id,
      });
      await expect(deleteColumn(columns.todo.id)).rejects.toMatchObject({
        status: 409,
      });
    });

    it("moves the column link along with the status on reimport", async () => {
      const { project, columns } = await setup();
      await runImport(project.id);
      const inProgress = {
        status: "in-progress",
        columnId: columns.inProgress.id,
      };

      remote.labels = ["status:in-progress"];
      expect(await runImport(project.id)).toMatchObject({ updated: 1 });
      expect(await storedTask()).toMatchObject(inProgress);

      // Neither an unknown status nor a missing one moves the task.
      for (const labels of [["status:hidden"], []]) {
        remote.labels = labels;
        expect(await runImport(project.id)).toMatchObject({ updated: 1 });
        expect(await storedTask()).toMatchObject(inProgress);
      }
    });
  },
);

describe("deleting a column that shows unlinked tasks", () => {
  it("is refused while a task linked to another column is shown in it", async () => {
    const { project, columns } = await createProject();
    await db.insert(schema.taskTable).values({
      projectId: project.id,
      title: "Stale link",
      number: 1,
      status: columns.inProgress.slug,
      columnId: columns.todo.id,
    });

    await expect(deleteColumn(columns.inProgress.id)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("ignores tasks linked to another column with the same slug", async () => {
    const { project, columns } = await createProject();
    const [duplicate] = await db
      .insert(schema.columnTable)
      .values({
        projectId: project.id,
        name: "To Do again",
        slug: columns.todo.slug,
        position: 9,
      })
      .returning();
    await db.insert(schema.taskTable).values({
      projectId: project.id,
      title: "Linked",
      number: 1,
      status: columns.todo.slug,
      columnId: columns.todo.id,
    });

    await expect(deleteColumn(duplicate.id)).resolves.toMatchObject({
      id: duplicate.id,
    });
  });

  it("is refused only while the project's own tasks are in it", async () => {
    const { project, columns } = await createProject();
    const other = await createProject();
    await db.insert(schema.taskTable).values(
      [project.id, other.project.id].map((projectId) => ({
        projectId,
        title: "Unlinked",
        number: 1,
        status: columns.todo.slug,
        columnId: null,
      })),
    );

    await expect(deleteColumn(columns.todo.id)).rejects.toMatchObject({
      status: 409,
    });
    await db
      .delete(schema.taskTable)
      .where(eq(schema.taskTable.projectId, project.id));
    await expect(deleteColumn(columns.todo.id)).resolves.toMatchObject({
      id: columns.todo.id,
    });
  });
});
