import { describe, expect, it } from "vite-plus/test";
import { decideAppRoute } from "./route-policy";
import type { AppScope } from "./scopes";

const grant = (scopes: AppScope[]) => ({ scopes, workspaceId: "ws-1" });
const all = grant([
  "tasks:read",
  "tasks:write",
  "comments:write",
  "webhooks:write",
]);
const noQuery = () => undefined;

describe("decideAppRoute", () => {
  it("allows task reads and writes by scope", () => {
    expect(decideAppRoute(all, "GET", "/task/abc", noQuery)).toEqual({
      allowed: true,
    });
    expect(decideAppRoute(all, "PUT", "/task/status/abc", noQuery)).toEqual({
      allowed: true,
    });
    expect(
      decideAppRoute(grant(["tasks:read"]), "PUT", "/task/status/abc", noQuery),
    ).toEqual({ allowed: false, reason: "scope", scope: "tasks:write" });
  });

  it("lets apps put labels on tasks", () => {
    expect(decideAppRoute(all, "PUT", "/label/l-1/task", noQuery)).toEqual({
      allowed: true,
    });
    expect(decideAppRoute(all, "POST", "/label", noQuery)).toEqual({
      allowed: true,
    });
  });

  it("needs comments:write for comments", () => {
    expect(
      decideAppRoute(
        grant(["tasks:write"]),
        "POST",
        "/comment/task-1",
        noQuery,
      ),
    ).toMatchObject({ allowed: false, scope: "comments:write" });
    expect(
      decideAppRoute(
        grant(["comments:write"]),
        "POST",
        "/activity/comment",
        noQuery,
      ),
    ).toEqual({ allowed: true });
  });

  it("refuses account, admin, key and project-changing routes", () => {
    for (const [method, path] of [
      ["GET", "/user/sessions"],
      ["GET", "/workspace"],
      ["DELETE", "/project/p-1"],
      ["POST", "/column/p-1"],
      ["GET", "/admin/users"],
      ["POST", "/generic-webhook-integration/p-1"],
      ["GET", "/notification"],
      ["DELETE", "/label/l-1"],
      ["PUT", "/label/l-1"],
    ] as const) {
      expect(decideAppRoute(all, method, path, noQuery)).toEqual({
        allowed: false,
        reason: "route",
      });
    }
  });

  it("only reaches the granted workspace by path or query", () => {
    expect(
      decideAppRoute(all, "GET", "/workspace/ws-1/members", noQuery),
    ).toEqual({
      allowed: true,
    });
    expect(decideAppRoute(all, "GET", "/workspace/ws-2", noQuery)).toEqual({
      allowed: false,
      reason: "workspace",
    });
    expect(
      decideAppRoute(all, "GET", "/task/by-ticket-id/KAN-1", (key) =>
        key === "workspaceId" ? "ws-1" : undefined,
      ),
    ).toEqual({ allowed: true });
    expect(
      decideAppRoute(all, "GET", "/task/by-ticket-id/KAN-1", noQuery),
    ).toEqual({
      allowed: false,
      reason: "workspace",
    });
  });
});
