// Keep in step with the MCP and CLI lists and the web sort menu;
// tests/api/task/sort-fields-parity.test.ts compares them.
export const TASK_SORT_FIELDS = [
  "createdAt",
  "priority",
  "dueDate",
  "position",
  "title",
  "number",
  "updatedAt",
] as const;
