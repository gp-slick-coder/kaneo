import { describe, expect, it } from "vite-plus/test";
import { customFieldChangeActivity } from "./custom-field-change-activity";

const field = {
  id: "f1",
  projectId: "p1",
  name: "Tags",
  type: "multiselect",
};

describe("customFieldChangeActivity", () => {
  it("records the old and new value under the field's current name", () => {
    expect(
      customFieldChangeActivity({
        taskId: "t1",
        userId: "u1",
        field,
        oldValue: '["a"]',
        newValue: '["a","b"]',
      }),
    ).toMatchObject({
      taskId: "t1",
      userId: "u1",
      type: "custom_field_changed",
      content: null,
      eventData: {
        fieldId: "f1",
        projectId: "p1",
        fieldName: "Tags",
        fieldType: "multiselect",
        oldValue: '["a"]',
        newValue: '["a","b"]',
      },
    });
  });

  it("stores empty values as null", () => {
    expect(
      customFieldChangeActivity({
        taskId: "t1",
        userId: "u1",
        field,
        oldValue: '["a"]',
        newValue: "[]",
      })?.eventData,
    ).toMatchObject({ oldValue: '["a"]', newValue: null });
  });

  it("skips changes between two kinds of empty", () => {
    expect(
      customFieldChangeActivity({
        taskId: "t1",
        userId: "u1",
        field,
        oldValue: undefined,
        newValue: "[]",
      }),
    ).toBeNull();
    expect(
      customFieldChangeActivity({
        taskId: "t1",
        userId: "u1",
        field,
        oldValue: "",
        newValue: "  ",
      }),
    ).toBeNull();
  });
});
