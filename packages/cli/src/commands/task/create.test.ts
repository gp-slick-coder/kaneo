import { expect, it } from "vite-plus/test";
import { resolvedTask } from "../../task-view/test-task-view.js";
import { runCommand } from "../../testing/run-command.js";
import { json } from "../../testing/test-layers.js";

function respond(path: string) {
  const task = { ...resolvedTask.task, userId: null };
  switch (path) {
    case "/api/project":
      return json([resolvedTask.project]);
    case "/api/column/p1":
      return json(resolvedTask.columns);
    case "/api/task/p1":
      return json(task);
    default:
      return json({}, 404);
  }
}

it.each([
  { flags: [], placement: undefined },
  { flags: ["--bottom"], placement: "bottom" },
])(
  "asks for the bottom of the column only with --bottom ($flags)",
  async ({ flags, placement }) => {
    const { result, requests } = await runCommand(
      ["task", "create", "Test", ...flags],
      respond,
    );
    expect(result).toMatchObject({ _tag: "Success" });
    const sent = requests
      .filter(({ method }) => method === "POST")
      .map(({ body }) => (body as { placement?: string }).placement);
    expect(sent).toEqual([placement]);
  },
);
