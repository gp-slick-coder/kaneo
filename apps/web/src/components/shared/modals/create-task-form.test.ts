import { describe, expect, it } from "vite-plus/test";
import {
  type CreateTaskDraft,
  emptyCreateTaskDraft,
  isCreateTaskDraftEmpty,
} from "@/lib/create-task-draft";
import {
  CREATE_TASK_FORM_FIELDS,
  createTaskDraftFromForm,
  createTaskFormFromDraft,
} from "./create-task-form";

const draft: CreateTaskDraft = {
  title: "Write docs",
  description: "Some **notes**",
  priority: "high",
  assigneeId: "user-3",
  startDate: "2026-12-01T00:00:00.000Z",
  dueDate: "2026-12-24T00:00:00.000Z",
  recurrence: { frequency: "daily", interval: 1, timeZone: "UTC" },
  chosenStatus: { slug: "in-progress", columnId: "column-2" },
  selectedProjectId: "project-1",
  labels: [{ id: "label-1", name: "Docs", color: "blue" }],
  customFieldValues: { "field-1": "42" },
  stagedAssetIds: ["asset-1"],
};

describe("create task form", () => {
  it("round-trips a draft through the form values", () => {
    const form = createTaskFormFromDraft(draft);
    expect(form.startDate).toEqual(new Date(draft.startDate as string));
    expect(
      createTaskDraftFromForm(
        form,
        {
          description: draft.description,
          stagedAssetIds: draft.stagedAssetIds,
        },
        [{ id: "field-1", defaultValue: "" }],
      ),
    ).toEqual(draft);
  });

  it("starts empty and leaves custom fields at their default out of drafts", () => {
    const form = {
      ...createTaskFormFromDraft(null),
      customFieldValues: { "field-1": "default", "field-2": "" },
    };
    const saved = createTaskDraftFromForm(
      form,
      { description: " ", stagedAssetIds: [] },
      [{ id: "field-1", defaultValue: "default" }, { id: "field-2" }],
    );
    expect(saved.customFieldValues).toEqual({});
    expect(isCreateTaskDraftEmpty(saved)).toBe(true);
  });

  it("keeps every draft field except the editor-held ones in state", () => {
    expect([...CREATE_TASK_FORM_FIELDS].sort()).toEqual(
      Object.keys(emptyCreateTaskDraft())
        .filter(
          (field) => field !== "description" && field !== "stagedAssetIds",
        )
        .sort(),
    );
  });
});
