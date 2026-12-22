import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  CREATE_TASK_DRAFT_TTL_MS,
  type CreateTaskDraft,
  clearAllCreateTaskDrafts,
  createTaskDraftKey,
  isCreateTaskDraftEmpty,
  readCreateTaskDraft,
  writeCreateTaskDraft,
} from "./create-task-draft";

const emptyDraft: CreateTaskDraft = {
  title: "",
  description: "",
  priority: "no-priority",
  assigneeId: "",
  recurrence: null,
  selectedProjectId: "",
  labels: [],
  customFieldValues: {},
  stagedAssetIds: [],
};

const key = createTaskDraftKey({
  userId: "user-1",
  workspaceId: "workspace-1",
  projectId: "project-1",
});

beforeEach(() => {
  localStorage.clear();
});

describe("create task drafts", () => {
  it("scopes drafts by user, workspace and where the dialog opened", () => {
    const keys = new Set([
      key,
      createTaskDraftKey({
        userId: "user-2",
        workspaceId: "workspace-1",
        projectId: "project-1",
      }),
      createTaskDraftKey({
        userId: "user-1",
        workspaceId: "workspace-2",
        projectId: "project-1",
      }),
      createTaskDraftKey({ userId: "user-1", workspaceId: "workspace-1" }),
      createTaskDraftKey({
        userId: "user-1",
        workspaceId: "workspace-1",
        projectId: "project-1",
        parentTaskId: "task-1",
      }),
    ]);
    expect(keys.size).toBe(5);
  });

  it("round-trips a draft", () => {
    const draft: CreateTaskDraft = {
      title: "Write docs",
      description: "Some **notes**",
      priority: "high",
      assigneeId: "user-3",
      startDate: "2026-12-01T00:00:00.000Z",
      dueDate: "2026-12-24T00:00:00.000Z",
      recurrence: {
        frequency: "weekly",
        interval: 2,
        timeZone: "Europe/Berlin",
        weekdays: [1, 3],
      },
      chosenStatus: { slug: "in-progress", columnId: "column-2" },
      selectedProjectId: "project-1",
      labels: [{ id: "label-1", name: "Docs", color: "blue" }],
      customFieldValues: { "field-1": "42" },
      stagedAssetIds: ["asset-1"],
    };
    writeCreateTaskDraft(key, draft);
    expect(readCreateTaskDraft(key)).toEqual(draft);
  });

  it("removes the stored draft once the form is empty again", () => {
    writeCreateTaskDraft(key, { ...emptyDraft, title: "Draft" });
    expect(localStorage.getItem(key)).not.toBeNull();
    writeCreateTaskDraft(key, emptyDraft);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("treats a whitespace-only draft as empty", () => {
    expect(isCreateTaskDraftEmpty({ ...emptyDraft, title: "  " })).toBe(true);
    expect(isCreateTaskDraftEmpty({ ...emptyDraft, priority: "low" })).toBe(
      false,
    );
    expect(
      isCreateTaskDraftEmpty({ ...emptyDraft, customFieldValues: { a: "" } }),
    ).toBe(false);
  });

  it("drops expired drafts, including those of other scopes", () => {
    const otherKey = createTaskDraftKey({
      userId: "user-1",
      workspaceId: "workspace-1",
    });
    const savedAt = 1_000_000;
    writeCreateTaskDraft(key, { ...emptyDraft, title: "Old" }, savedAt);
    writeCreateTaskDraft(otherKey, { ...emptyDraft, title: "Old" }, savedAt);

    expect(
      readCreateTaskDraft(key, savedAt + CREATE_TASK_DRAFT_TTL_MS - 1)?.title,
    ).toBe("Old");
    expect(
      readCreateTaskDraft(key, savedAt + CREATE_TASK_DRAFT_TTL_MS + 1),
    ).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem(otherKey)).toBeNull();
  });

  it("ignores corrupt values and falls back for invalid fields", () => {
    localStorage.setItem(key, "{not json");
    expect(readCreateTaskDraft(key)).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();

    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        savedAt: Date.now(),
        draft: {
          title: "Kept",
          priority: "very-high",
          startDate: "not a date",
          recurrence: { frequency: "hourly", interval: 1, timeZone: "UTC" },
          labels: [{ name: 3 }, { name: "Ok", color: "red" }],
          customFieldValues: { a: "1", b: 2 },
          stagedAssetIds: ["x", 4],
        },
      }),
    );
    expect(readCreateTaskDraft(key)).toEqual({
      ...emptyDraft,
      title: "Kept",
      labels: [{ id: "", name: "Ok", color: "red" }],
      customFieldValues: { a: "1" },
      stagedAssetIds: ["x"],
    });
  });

  it("clears every draft but leaves other site data alone", () => {
    writeCreateTaskDraft(key, { ...emptyDraft, title: "A" });
    writeCreateTaskDraft(
      createTaskDraftKey({ userId: "user-2", workspaceId: "workspace-9" }),
      { ...emptyDraft, title: "B" },
    );
    localStorage.setItem("kaneo:other", "1");

    clearAllCreateTaskDrafts();

    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("kaneo:other")).toBe("1");
  });
});
