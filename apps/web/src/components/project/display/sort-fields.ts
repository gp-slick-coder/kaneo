// Must stay free of runtime imports: tests/api/task/sort-fields-parity.test.ts
// imports it from the API test suite.
import type { SortConfig, SortField } from "@/lib/sort-tasks";

export const SORT_FIELDS: SortField[] = [
  "position",
  "createdAt",
  "updatedAt",
  "priority",
  "dueDate",
  "title",
  "number",
];

export const MANUAL_SORT: SortConfig = { field: "position", direction: "asc" };

export function nextSortForField(field: SortField): SortConfig {
  if (field === "position") return MANUAL_SORT;
  const descending = field === "priority" || field === "updatedAt";
  return { field, direction: descending ? "desc" : "asc" };
}
