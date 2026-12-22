import { expect, it } from "vite-plus/test";
import { APP_SCOPES, parseScopes } from "./scopes";

it("defaults to all scopes and rejects unknown ones", () => {
  expect(parseScopes(undefined)).toEqual([...APP_SCOPES]);
  expect(parseScopes("comments:write  tasks:read")).toEqual([
    "tasks:read",
    "comments:write",
  ]);
  expect(parseScopes("tasks:read admin")).toBeNull();
});
