import { describe, expect, it } from "vite-plus/test";
import { describeCustomFieldChange } from "./describe-custom-field-change";

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

const change = (
  fieldType: string,
  oldValue: string | null,
  newValue: string | null,
) => ({ fieldName: "Estimate", fieldType, oldValue, newValue });

describe("describeCustomFieldChange", () => {
  it("uses the activity keys", () => {
    expect(describeCustomFieldChange(change("number", null, "3"), t)).toBe(
      'activity:setCustomField {"field":"Estimate","value":"3"}',
    );
    expect(describeCustomFieldChange(change("number", "3", "5"), t)).toBe(
      'activity:changedCustomField {"field":"Estimate","from":"3","to":"5"}',
    );
    expect(describeCustomFieldChange(change("number", "5", null), t)).toBe(
      'activity:clearedCustomField {"field":"Estimate"}',
    );
    expect(
      describeCustomFieldChange(
        { fieldName: null, fieldType: "text", oldValue: null, newValue: null },
        t,
      ),
    ).toBe("activity:changedHiddenCustomField");
    expect(
      describeCustomFieldChange(change("boolean", "false", "true"), t),
    ).toBe(
      'activity:changedCustomField {"field":"Estimate","from":"activity:customFieldNo","to":"activity:customFieldYes"}',
    );
  });

  it("formats dates for the reader", () => {
    expect(
      describeCustomFieldChange(change("date", null, "2026-12-24"), t),
    ).toMatch(/24/);
    expect(describeCustomFieldChange(change("date", null, "soon"), t)).toBe(
      'activity:setCustomField {"field":"Estimate","value":"soon"}',
    );
  });
});
