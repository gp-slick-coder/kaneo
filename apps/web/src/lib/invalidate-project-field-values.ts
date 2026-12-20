import type { QueryClient } from "@tanstack/react-query";
import { invalidateAfterFetch } from "./invalidate-after-fetch";
import {
  projectFieldFilterValuesKey,
  projectFieldValuesKey,
} from "./custom-field-query-keys";

export function invalidateProjectFieldValues(
  client: QueryClient,
  projectId: string,
) {
  for (const queryKey of [
    projectFieldValuesKey(projectId),
    projectFieldFilterValuesKey(projectId),
  ]) {
    // Invalidation reuses a pending first load, which may predate the change.
    for (const query of client.getQueryCache().findAll({
      queryKey,
      exact: true,
      fetchStatus: "fetching",
    })) {
      if (query.state.data === undefined)
        invalidateAfterFetch(client, query, "active");
    }
    void client.invalidateQueries({ queryKey });
  }
}
