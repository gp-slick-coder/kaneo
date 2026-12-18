// Mirrors the API sortBy values; tests/api/task/sort-fields-parity.test.ts
// compares them, so this module must stay free of runtime imports.
export const TASK_SORT_FIELDS = [
  "createdAt",
  "priority",
  "dueDate",
  "position",
  "title",
  "number",
  "updatedAt",
] as const;
