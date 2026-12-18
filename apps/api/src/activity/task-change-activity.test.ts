import { describe, expect, it } from "vite-plus/test";
import { readTaskChange } from "./task-change-activity";

describe("readTaskChange", () => {
  it("reads task changes, including old rows with missing fields", () => {
    expect(
      readTaskChange({
        type: "moved",
        eventData: { fromProjectId: "a", toProjectId: "b" },
      }),
    ).toEqual({
      type: "moved",
      eventData: { fromProjectId: "a", toProjectId: "b" },
    });
    expect(readTaskChange({ type: "unassigned", eventData: {} })).toEqual({
      type: "unassigned",
      eventData: {},
    });
  });

  it("ignores other entries and data that is not an object", () => {
    expect(
      readTaskChange({ type: "comment", eventData: { text: "x" } }),
    ).toBeNull();
    expect(readTaskChange({ type: "toString", eventData: {} })).toBeNull();
    expect(readTaskChange({ type: "moved", eventData: null })).toBeNull();
    expect(readTaskChange({ type: "moved", eventData: ["a"] })).toBeNull();
    expect(readTaskChange({ type: "title_changed" })).toBeNull();
  });
});
