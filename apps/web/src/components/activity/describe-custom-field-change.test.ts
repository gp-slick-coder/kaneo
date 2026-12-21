import { describe, expect, it } from "vite-plus/test";
import {
  describeCustomFieldChange,
  formatCustomFieldChangeValue,
} from "./describe-custom-field-change";

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

describe("formatCustomFieldChangeValue", () => {
  it("reads empty values as null", () => {
    expect(formatCustomFieldChangeValue("text", null, t)).toBeNull();
    expect(formatCustomFieldChangeValue("text", "  ", t)).toBeNull();
    expect(formatCustomFieldChangeValue("multiselect", "[]", t)).toBeNull();
  });

  it("formats values by field type", () => {
    expect(formatCustomFieldChangeValue("boolean", "true", t)).toBe(
      "activity:customFieldYes",
    );
    expect(formatCustomFieldChangeValue("boolean", "false", t)).toBe(
      "activity:customFieldNo",
    );
    expect(
      formatCustomFieldChangeValue("multiselect", '["Web","API"]', t),
    ).toBe("Web, API");
    expect(formatCustomFieldChangeValue("date", "2026-12-24", t)).toMatch(/24/);
    expect(formatCustomFieldChangeValue("date", "soon", t)).toBe("soon");
    expect(formatCustomFieldChangeValue("number", "42", t)).toBe("42");
  });

  it("shortens long text", () => {
    const text = formatCustomFieldChangeValue("text", "a".repeat(200), t);
    expect(text).toHaveLength(80);
    expect(text?.endsWith("…")).toBe(true);
  });
});

describe("describeCustomFieldChange", () => {
  const change = (oldValue: string | null, newValue: string | null) => ({
    fieldName: "Estimate",
    fieldType: "number",
    oldValue,
    newValue,
  });

  it("describes setting, changing and clearing a value", () => {
    expect(describeCustomFieldChange(change(null, "3"), t)).toBe(
      'activity:setCustomField {"field":"Estimate","value":"3"}',
    );
    expect(describeCustomFieldChange(change("3", "5"), t)).toBe(
      'activity:changedCustomField {"field":"Estimate","from":"3","to":"5"}',
    );
    expect(describeCustomFieldChange(change("5", null), t)).toBe(
      'activity:clearedCustomField {"field":"Estimate"}',
    );
  });

  it("shows a change from a hidden project without name or values", () => {
    expect(
      describeCustomFieldChange(
        { fieldName: null, fieldType: "text", oldValue: null, newValue: null },
        t,
      ),
    ).toBe("activity:changedHiddenCustomField");
  });
});
