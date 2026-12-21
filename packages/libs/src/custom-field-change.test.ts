import { describe, expect, it } from "vite-plus/test";
import {
  type CustomFieldChangeText,
  describeCustomFieldChange,
  formatCustomFieldChangeValue,
} from "./custom-field-change";

const text: CustomFieldChangeText = {
  t: (message, values) =>
    values ? `${message} ${JSON.stringify(values)}` : message,
  formatDate: (value) => (value === "2026-12-24" ? "Dec 24" : null),
};

describe("formatCustomFieldChangeValue", () => {
  it("reads empty values as null", () => {
    expect(formatCustomFieldChangeValue("text", null, text)).toBeNull();
    expect(formatCustomFieldChangeValue("text", undefined, text)).toBeNull();
    expect(formatCustomFieldChangeValue("text", "  ", text)).toBeNull();
    expect(formatCustomFieldChangeValue("multiselect", "[]", text)).toBeNull();
  });

  it("formats values by field type", () => {
    expect(formatCustomFieldChangeValue("boolean", "true", text)).toBe("yes");
    expect(formatCustomFieldChangeValue("boolean", "false", text)).toBe("no");
    expect(
      formatCustomFieldChangeValue("multiselect", '["Web","API"]', text),
    ).toBe("Web, API");
    expect(formatCustomFieldChangeValue("multiselect", "Web", text)).toBe(
      "Web",
    );
    expect(formatCustomFieldChangeValue("date", "2026-12-24", text)).toBe(
      "Dec 24",
    );
    expect(formatCustomFieldChangeValue("date", "soon", text)).toBe("soon");
    expect(formatCustomFieldChangeValue("number", " 42 ", text)).toBe("42");
  });

  it("shortens long text", () => {
    const value = formatCustomFieldChangeValue("text", "a".repeat(200), text);
    expect(value).toHaveLength(80);
    expect(value?.endsWith("…")).toBe(true);
  });

  it("does not split characters when shortening", () => {
    const value = formatCustomFieldChangeValue("text", "😀".repeat(100), text);
    expect([...(value ?? "")]).toHaveLength(80);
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
    expect(describeCustomFieldChange(change(null, "3"), text)).toBe(
      'set {"field":"Estimate","value":"3"}',
    );
    expect(describeCustomFieldChange(change("3", "5"), text)).toBe(
      'changed {"field":"Estimate","from":"3","to":"5"}',
    );
    expect(describeCustomFieldChange(change("5", null), text)).toBe(
      'cleared {"field":"Estimate"}',
    );
  });

  it("shows a change from a hidden project without name or values", () => {
    expect(
      describeCustomFieldChange(
        { fieldName: null, fieldType: "text", oldValue: null, newValue: null },
        text,
      ),
    ).toBe("hidden");
  });
});
