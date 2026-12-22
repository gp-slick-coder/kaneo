import { expect, it } from "vite-plus/test";
import { satisfies } from "../../utils/role-permissions";
import { scopePermissions } from "./scope-permissions";

it("caps app permissions at the union of the granted scopes", () => {
  const read = scopePermissions(["tasks:read"]);
  expect(satisfies(read, { task: ["read"], project: ["read"] })).toBe(true);
  expect(satisfies(read, { task: ["update"] })).toBe(false);

  const write = scopePermissions(["tasks:read", "tasks:write"]);
  expect(satisfies(write, { task: ["create", "update", "assign"] })).toBe(true);
  expect(satisfies(write, { task: ["delete"] })).toBe(false);
  expect(satisfies(write, { project: ["update"] })).toBe(false);
  expect(satisfies(write, { label: ["delete"] })).toBe(false);
  expect(satisfies(write, { workspace: ["manage_settings"] })).toBe(false);

  expect(
    satisfies(scopePermissions(["webhooks:write"]), { task: ["read"] }),
  ).toBe(false);
});
