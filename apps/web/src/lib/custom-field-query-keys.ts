// First key segments of every custom field query. Workspace eviction spreads
// these into its private prefixes, so a renamed key cannot outlive a switch.
export const CUSTOM_FIELD_QUERY_PREFIXES = [
  "custom-fields",
  "custom-field-values",
  "custom-field-filter-values",
] as const;

const [fieldsPrefix, valuesPrefix, filterValuesPrefix] =
  CUSTOM_FIELD_QUERY_PREFIXES;

export function customFieldsKey(projectId: string) {
  return [fieldsPrefix, projectId] as const;
}

export function projectFieldValuesKey(projectId: string) {
  return [valuesPrefix, projectId] as const;
}

export function projectFieldFilterValuesKey(projectId: string) {
  return [filterValuesPrefix, projectId] as const;
}

/**
 * Per-task custom field values live under their own `task` segment so they
 * never share a prefix with the per-project list at
 * `projectFieldValuesKey(projectId)`. A project invalidation then reaches
 * only that project, and the task queries can be invalidated as a group.
 */
export const allTaskFieldValuesKey = [valuesPrefix, "task"] as const;

export function taskFieldValuesKey(taskId: string) {
  return [...allTaskFieldValuesKey, taskId] as const;
}
