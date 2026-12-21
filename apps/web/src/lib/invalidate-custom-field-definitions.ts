import type { QueryClient } from "@tanstack/react-query";
import { invalidateProjectFieldValues } from "./invalidate-project-field-values";
import {
  allTaskFieldValuesKey,
  customFieldsKey,
} from "./custom-field-query-keys";

/**
 * Refreshes everything a field definition change can stale: the project's
 * definitions, its value lists, and open task panels. Editing or deleting a
 * field can rewrite the stored values of many tasks at once, and a task
 * values key does not say which project the task belongs to.
 */
export function invalidateCustomFieldDefinitions(
  client: QueryClient,
  projectId: string,
) {
  invalidateProjectFieldValues(client, projectId);
  return Promise.all([
    client.invalidateQueries({ queryKey: customFieldsKey(projectId) }),
    client.invalidateQueries({ queryKey: allTaskFieldValuesKey }),
  ]);
}
