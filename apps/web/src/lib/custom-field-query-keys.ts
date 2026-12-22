export function customFieldsKey(projectId: string) {
  return ["custom-fields", projectId] as const;
}

export function projectFieldValuesKey(projectId: string) {
  return ["custom-field-values", projectId] as const;
}

export function projectFieldFilterValuesKey(projectId: string) {
  return ["custom-field-filter-values", projectId] as const;
}

/**
 * Per-task custom field values live under their own `task` segment so they
 * never share a prefix with the per-project list at
 * `projectFieldValuesKey(projectId)`. A project invalidation then reaches
 * only that project, and the task queries can be invalidated as a group.
 */
export const allTaskFieldValuesKey = ["custom-field-values", "task"] as const;

export function taskFieldValuesKey(taskId: string) {
  return [...allTaskFieldValuesKey, taskId] as const;
}
