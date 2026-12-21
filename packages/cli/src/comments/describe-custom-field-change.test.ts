import { describe, expect, it } from "vite-plus/test";
import {
  describeCustomFieldChange,
  formatCustomFieldChangeValue,
} from "./describe-custom-field-change.js";

const now = new Date(2026, 9, 8, 15, 0);

describe("formatCustomFieldChangeValue", () => {
  it("formats values by field type", () => {
    expect(formatCustomFieldChangeValue("boolean", "true", now)).toBe("Yes");
    expect(formatCustomFieldChangeValue("boolean", "false", now)).toBe("No");
    expect(
      formatCustomFieldChangeValue("multiselect", '["Web","API"]', now),
    ).toBe("Web, API");
    expect(formatCustomFieldChangeValue("multiselect", "[]", now)).toBeNull();
    expect(formatCustomFieldChangeValue("date", "2026-12-24", now)).toBe(
      "Dec 24",
    );
    expect(formatCustomFieldChangeValue("date", "2025-01-02", now)).toBe(
      "Jan 2, 2025",
    );
    expect(formatCustomFieldChangeValue("text", null, now)).toBeNull();
    expect(
      formatCustomFieldChangeValue("text", "a".repeat(200), now),
    ).toHaveLength(80);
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
    expect(describeCustomFieldChange(change(null, "3"), now)).toBe(
      "set Estimate to 3",
    );
    expect(describeCustomFieldChange(change("3", "5"), now)).toBe(
      "changed Estimate from 3 to 5",
    );
    expect(describeCustomFieldChange(change("5", null), now)).toBe(
      "cleared Estimate",
    );
  });

  it("shows a change from a hidden project without name or values", () => {
    expect(
      describeCustomFieldChange(
        { fieldName: null, fieldType: "text", oldValue: null, newValue: null },
        now,
      ),
    ).toBe("changed a custom field");
  });
});
