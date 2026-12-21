import { taskChangeActivity } from "../activity/task-change-activity";

// Blank text and an empty multiselect both mean "no value".
function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" || trimmed === "[]" ? null : trimmed;
}

/**
 * The history entry for a person's edit of a custom field value, or null when
 * the value did not really change.
 */
export function customFieldChangeActivity({
  taskId,
  userId,
  field,
  oldValue,
  newValue,
}: {
  taskId: string;
  userId: string | null;
  field: { id: string; name: string; type: string };
  oldValue: string | null | undefined;
  newValue: string | null | undefined;
}) {
  const before = emptyToNull(oldValue);
  const after = emptyToNull(newValue);
  if (before === after) return null;
  return taskChangeActivity({ taskId, userId }, "custom_field_changed", {
    fieldId: field.id,
    fieldName: field.name,
    fieldType: field.type,
    oldValue: before,
    newValue: after,
  });
}
