import { describe, expect, it } from "vite-plus/test";
import { SORT_FIELDS as WEB_SORT_FIELDS } from "../../../apps/web/src/components/project/display/sort-fields";
import { TASK_SORT_FIELDS } from "../../../apps/api/src/task/sort-fields";
import { listTasksQuery } from "../../../apps/api/src/task/schema";
import { API_SORT as CLI_SORT } from "../../../packages/cli/src/tasks/sort-fields";
import { TASK_SORT_FIELDS as MCP_SORT_FIELDS } from "../../../packages/mcp/src/tools/task-sort-fields";

// MCP and the CLI are published without the API, so each keeps its own list.
describe("task sort fields", () => {
  const api = [...TASK_SORT_FIELDS].sort();

  it("are the values the list endpoint accepts", () => {
    expect([...listTasksQuery.shape.sortBy.unwrap().options].sort()).toEqual(
      api,
    );
  });

  it.each([
    ["MCP list_tasks", MCP_SORT_FIELDS],
    ["CLI --sort", Object.values(CLI_SORT)],
    ["web sort menu", WEB_SORT_FIELDS],
  ])("match in %s", (_surface, fields) => {
    expect([...fields].sort()).toEqual(api);
  });
});
