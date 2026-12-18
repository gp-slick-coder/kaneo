// Mirrors the API sortBy values; tests/api/task/sort-fields-parity.test.ts
// compares them.
export const TASK_SORT_FIELDS = [
  "createdAt",
  "priority",
  "dueDate",
  "position",
  "title",
  "number",
  "updatedAt",
] as const;
