import { describe, expect, it } from "vite-plus/test";
import {
  describeCustomFieldChange,
  displayCustomFieldValue,
} from "./custom-field-change-text";

describe("displayCustomFieldValue", () => {
  it("shows cleared values as empty", () => {
    expect(displayCustomFieldValue(null, "text")).toBe("empty");
    expect(displayCustomFieldValue("", "number")).toBe("empty");
    expect(displayCustomFieldValue("[]", "multiselect")).toBe("empty");
  });

  it("formats booleans and multiselect values", () => {
    expect(displayCustomFieldValue("true", "boolean")).toBe("Yes");
    expect(displayCustomFieldValue("false", "boolean")).toBe("No");
    expect(displayCustomFieldValue('["Web","API"]', "multiselect")).toBe(
      "Web, API",
    );
  });

  it("flattens and shortens long text", () => {
    const value = displayCustomFieldValue(`a\n${"b".repeat(200)}`, "text");
    expect(value.startsWith("a b")).toBe(true);
    expect(value).toHaveLength(80);
    expect(value.endsWith("…")).toBe(true);
  });
});

describe("describeCustomFieldChange", () => {
  it("describes both sides of the change", () => {
    expect(
      describeCustomFieldChange({
        fieldName: "Estimate",
        fieldType: "number",
        oldValue: null,
        newValue: "3",
      }),
    ).toEqual({ field: "Estimate", from: "empty", to: "3" });
  });
});
