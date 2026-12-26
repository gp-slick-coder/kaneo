import { expect, it } from "vite-plus/test";
import { describeCustomFieldChange } from "./describe-custom-field-change";

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

it("names no field when the API hides the change's project", () => {
  expect(
    describeCustomFieldChange(
      { fieldName: null, fieldType: "text", oldValue: null, newValue: null },
      null,
      t,
    ),
  ).toBe("activity:updatedCustomField");
});
