import { describe, expect, it } from "vite-plus/test";
import { describeCustomFieldChange } from "./describe-custom-field-change.js";

const now = new Date(2026, 9, 8, 15, 0);

const change = (
  fieldType: string,
  oldValue: string | null,
  newValue: string | null,
) => ({ fieldName: "Estimate", fieldType, oldValue, newValue });

describe("describeCustomFieldChange", () => {
  it("describes setting, changing and clearing a value", () => {
    expect(describeCustomFieldChange(change("number", null, "3"), now)).toBe(
      "set Estimate to 3",
    );
    expect(describeCustomFieldChange(change("number", "3", "5"), now)).toBe(
      "changed Estimate from 3 to 5",
    );
    expect(describeCustomFieldChange(change("number", "5", null), now)).toBe(
      "cleared Estimate",
    );
    expect(
      describeCustomFieldChange(change("boolean", "false", "true"), now),
    ).toBe("changed Estimate from No to Yes");
  });

  it("shows dates as a calendar day, with the year only when it differs", () => {
    expect(
      describeCustomFieldChange(
        change("date", "2025-01-02", "2026-12-24"),
        now,
      ),
    ).toBe("changed Estimate from Jan 2, 2025 to Dec 24");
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
