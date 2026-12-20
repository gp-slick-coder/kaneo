import { describe, expect, it } from "vite-plus/test";
import {
  taskEventMessageType,
  taskEventRefreshHints,
} from "../../../apps/api/src/ws/task-event-mapping";

describe("taskEventMessageType", () => {
  it.each([
    ["task.created", "TASK_CREATED"],
    ["task.deleted", "TASK_DELETED"],
    ["task-relation.deleted", "TASK_RELATION_UPDATED"],
    ["task.label_deleted", "TASK_LABEL_UPDATED"],
    ["comment.updated", "COMMENT_UPDATED"],
    ["task.status_changed", "TASK_UPDATED"],
  ])("maps %s to %s", (eventName, type) => {
    expect(taskEventMessageType(eventName)).toBe(type);
  });
});

describe("taskEventRefreshHints", () => {
  it("asks for a title refresh on title changes", () => {
    expect(taskEventRefreshHints("task.title_changed")).toEqual({
      taskTitleChanged: true,
    });
    expect(taskEventRefreshHints("task.updated", true)).toEqual({
      taskTitleChanged: true,
    });
  });

  it("asks for a custom field refresh on value changes", () => {
    expect(taskEventRefreshHints("task.custom_field_changed")).toEqual({
      customFieldsChanged: true,
    });
  });

  it("adds no hints to other events", () => {
    expect(taskEventRefreshHints("task.priority_changed")).toEqual({});
  });
});
