/**
 * Per-task custom field values live under their own `task` segment so they
 * never share a prefix with the per-project list at
 * `["custom-field-values", projectId]`. A project invalidation then reaches
 * only that project, and the task queries can be invalidated as a group.
 */
export const allTaskFieldValuesKey = ["custom-field-values", "task"] as const;

export function taskFieldValuesKey(taskId: string) {
  return [...allTaskFieldValuesKey, taskId] as const;
}
