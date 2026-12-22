import { describe, expect, it } from "vite-plus/test";
import { describeCustomFieldChange } from "./describe-custom-field-change";

const change = (
  fieldType: string,
  oldValue: string | null,
  newValue: string | null,
) => ({ fieldId: "f1", fieldName: "Estimate", fieldType, oldValue, newValue });

describe("describeCustomFieldChange", () => {
  it("uses the mobile copy", () => {
    expect(describeCustomFieldChange(change("number", null, "3"))).toBe(
      "set Estimate to 3",
    );
    expect(describeCustomFieldChange(change("number", "3", "5"))).toBe(
      "changed Estimate from 3 to 5",
    );
    expect(describeCustomFieldChange(change("number", "5", null))).toBe(
      "cleared Estimate",
    );
    expect(describeCustomFieldChange(change("boolean", "false", "true"))).toBe(
      "changed Estimate from No to Yes",
    );
    expect(
      describeCustomFieldChange({
        fieldName: null,
        fieldType: "text",
        oldValue: null,
        newValue: null,
      }),
    ).toBe("changed a custom field");
    expect(describeCustomFieldChange(undefined)).toBe("changed a custom field");
  });

  it("formats dates for the reader", () => {
    expect(
      describeCustomFieldChange(change("date", null, "2026-12-24")),
    ).toMatch(/24/);
  });
});
