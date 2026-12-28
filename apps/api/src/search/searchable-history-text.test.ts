import { describe, expect, it } from "vite-plus/test";
import { PROJECT_SCOPED_HISTORY } from "../activity/project-scoped-history";
import { SEARCHABLE_HISTORY_KEYS } from "./searchable-history-text";

describe("SEARCHABLE_HISTORY_KEYS", () => {
  it.each(
    Object.keys(PROJECT_SCOPED_HISTORY) as Array<
      keyof typeof PROJECT_SCOPED_HISTORY
    >,
  )("only matches %s details through the project they belong to", (type) => {
    const { keys, scopedBy } = SEARCHABLE_HISTORY_KEYS[type];
    const projectKeys: readonly string[] = PROJECT_SCOPED_HISTORY[type];

    expect(Object.keys(scopedBy).sort()).toEqual([...keys].sort());
    for (const projectKey of Object.values(scopedBy))
      expect(projectKeys).toContain(projectKey);
  });
});
