import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vite-plus/test";
import {
  allTaskFieldValuesKey,
  customFieldsKey,
  projectFieldFilterValuesKey,
  projectFieldValuesKey,
  taskFieldValuesKey,
} from "./custom-field-query-keys";
import { evictWorkspaceCache } from "./evict-workspace-cache";

// Keys built by the shared key modules must be evicted on a workspace switch
// even when nothing in the cache ties them to a workspace.
it.each([
  { key: customFieldsKey("unknown-project") },
  { key: projectFieldValuesKey("unknown-project") },
  { key: projectFieldFilterValuesKey("unknown-project") },
  { key: taskFieldValuesKey("unknown-task") },
  { key: allTaskFieldValuesKey },
])("evicts $key on a workspace switch", ({ key }) => {
  const client = new QueryClient();
  client.setQueryData(key, [{ value: "private" }]);
  evictWorkspaceCache(client, "revoked");
  expect(client.getQueryData(key)).toBeUndefined();
  client.clear();
});
