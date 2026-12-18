import type { TaskCustomFieldChangedEvent } from "../types";

const MAX_VALUE_LENGTH = 80;

function shorten(value: string): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= MAX_VALUE_LENGTH
    ? flat
    : `${flat.slice(0, MAX_VALUE_LENGTH - 1)}…`;
}

// Custom field values are stored as strings; multiselect values are JSON arrays.
export function displayCustomFieldValue(
  value: string | null,
  type: string,
): string {
  if (!value) return "empty";
  if (type === "boolean") {
    if (value === "true") return "Yes";
    if (value === "false") return "No";
  }
  if (type === "multiselect") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.length === 0 ? "empty" : shorten(parsed.join(", "));
      }
    } catch {
      // Fall through to the raw value.
    }
  }
  return shorten(value);
}

export function describeCustomFieldChange(
  event: Pick<
    TaskCustomFieldChangedEvent,
    "fieldName" | "fieldType" | "oldValue" | "newValue"
  >,
): { field: string; from: string; to: string } {
  return {
    field: shorten(event.fieldName),
    from: displayCustomFieldValue(event.oldValue, event.fieldType),
    to: displayCustomFieldValue(event.newValue, event.fieldType),
  };
}
