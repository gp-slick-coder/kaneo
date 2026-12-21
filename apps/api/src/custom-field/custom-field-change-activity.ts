import type db from "../database";
import { recordTaskActivities } from "../activity/record-task-activities";
import { taskChangeActivity } from "../activity/task-change-activity";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type CustomFieldChange = {
  taskId: string;
  userId: string | null;
  field: { id: string; projectId: string; name: string; type: string };
  oldValue: string | null | undefined;
  newValue: string | null | undefined;
};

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
}: CustomFieldChange) {
  const before = emptyToNull(oldValue);
  const after = emptyToNull(newValue);
  if (before === after) return null;
  return taskChangeActivity({ taskId, userId }, "custom_field_changed", {
    fieldId: field.id,
    projectId: field.projectId,
    fieldName: field.name,
    fieldType: field.type,
    oldValue: before,
    newValue: after,
  });
}

/**
 * Records a custom field edit in the task history. Call it after the task row
 * is updated in the same transaction: merging relies on that row lock.
 */
export async function recordCustomFieldChange(
  tx: Transaction,
  change: CustomFieldChange,
) {
  const activity = customFieldChangeActivity(change);
  if (activity) await recordTaskActivities(tx, [activity]);
}
