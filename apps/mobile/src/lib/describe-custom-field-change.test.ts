import { describe, expect, it } from "vite-plus/test";
import {
  describeCustomFieldChange,
  formatCustomFieldChangeValue,
} from "./describe-custom-field-change";

const change = (oldValue: string | null, newValue: string | null) => ({
  fieldId: "f1",
  fieldName: "Estimate",
  fieldType: "number",
  oldValue,
  newValue,
});

describe("formatCustomFieldChangeValue", () => {
  it("formats values by field type", () => {
    expect(formatCustomFieldChangeValue("boolean", "true")).toBe("Yes");
    expect(formatCustomFieldChangeValue("boolean", "false")).toBe("No");
    expect(formatCustomFieldChangeValue("multiselect", '["Web","API"]')).toBe(
      "Web, API",
    );
    expect(formatCustomFieldChangeValue("multiselect", "[]")).toBeNull();
    expect(formatCustomFieldChangeValue("date", "2026-12-24")).toMatch(/24/);
    expect(formatCustomFieldChangeValue("text", null)).toBeNull();
    expect(formatCustomFieldChangeValue("text", "a".repeat(200))).toHaveLength(
      80,
    );
  });
});

describe("describeCustomFieldChange", () => {
  it("describes setting, changing and clearing a value", () => {
    expect(describeCustomFieldChange(change(null, "3"))).toBe(
      "set Estimate to 3",
    );
    expect(describeCustomFieldChange(change("3", "5"))).toBe(
      "changed Estimate from 3 to 5",
    );
    expect(describeCustomFieldChange(change("5", null))).toBe(
      "cleared Estimate",
    );
  });

  it("shows a change from a hidden project without name or values", () => {
    expect(
      describeCustomFieldChange({
        fieldName: null,
        fieldType: "text",
        oldValue: null,
        newValue: null,
      }),
    ).toBe("changed a custom field");
  });
});
