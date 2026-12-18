// Must stay free of runtime imports: tests/api/task/sort-fields-parity.test.ts
// imports it from the API test suite.
import type { TaskSortField } from "./load-board.js";

export const SORT_FIELDS = [
  "created",
  "priority",
  "due",
  "position",
  "title",
  "number",
  "updated",
] as const;
export type SortField = (typeof SORT_FIELDS)[number];

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const API_SORT: Readonly<Record<SortField, TaskSortField>> = {
  created: "createdAt",
  priority: "priority",
  due: "dueDate",
  position: "position",
  title: "title",
  number: "number",
  updated: "updatedAt",
};
