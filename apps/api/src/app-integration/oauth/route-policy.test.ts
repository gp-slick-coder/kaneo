import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { APP_ROUTES, decideAppRoute, openApiTemplate } from "./route-policy";
import type { AppScope } from "./scopes";

const grant = (scopes: AppScope[]) => ({ scopes, workspaceId: "ws-1" });
const all = grant([
  "tasks:read",
  "tasks:write",
  "comments:write",
  "webhooks:write",
]);
const noQuery = () => undefined;
const decide = (
  scopes: ReturnType<typeof grant>,
  method: string,
  template: string | null,
  path: string,
  query: (key: string) => string | undefined = noQuery,
) => decideAppRoute(scopes, method, template, path, query);

describe("decideAppRoute", () => {
  it("allows task reads and writes by scope", () => {
    expect(decide(all, "GET", "/task/{id}", "/task/abc")).toEqual({
      allowed: true,
    });
    expect(decide(all, "PUT", "/task/status/{id}", "/task/status/abc")).toEqual(
      { allowed: true },
    );
    expect(
      decide(
        grant(["tasks:read"]),
        "PUT",
        "/task/status/{id}",
        "/task/status/abc",
      ),
    ).toEqual({ allowed: false, reason: "scope", scope: "tasks:write" });
  });

  it("needs comments:write for comments", () => {
    expect(
      decide(
        grant(["tasks:write"]),
        "POST",
        "/comment/{taskId}",
        "/comment/task-1",
      ),
    ).toMatchObject({ allowed: false, scope: "comments:write" });
    expect(
      decide(
        grant(["comments:write"]),
        "POST",
        "/activity/comment",
        "/activity/comment",
      ),
    ).toEqual({ allowed: true });
  });

  it("matches the handling route, not a path that looks like an allowed one", () => {
    // POST /task/reorder would match the POST /task/{projectId} pattern.
    for (const [method, template] of [
      ["POST", "/task/reorder"],
      ["PATCH", "/task/bulk"],
      ["POST", "/task/import/{projectId}"],
      ["DELETE", "/task/{id}"],
      ["PUT", "/task/move/{id}"],
      ["DELETE", "/project/{id}"],
      ["PUT", "/label/{id}"],
      ["DELETE", "/label/{id}"],
      ["GET", "/user/sessions"],
      ["GET", "/workspace"],
      ["GET", "/notification"],
      ["GET", "/task/{id}/unlisted"],
    ] as const) {
      expect(decide(all, method, template, template)).toEqual({
        allowed: false,
        reason: "route",
      });
    }
    expect(decide(all, "GET", null, "/task/abc")).toEqual({
      allowed: false,
      reason: "route",
    });
  });

  it("only reaches the granted workspace by path or query", () => {
    expect(
      decide(
        all,
        "GET",
        "/workspace/{workspaceId}/members",
        "/workspace/ws-1/members",
      ),
    ).toEqual({ allowed: true });
    expect(
      decide(all, "GET", "/workspace/{workspaceId}", "/workspace/ws-2"),
    ).toEqual({ allowed: false, reason: "workspace" });
    const byTicket = "/task/by-ticket-id/{ticketId}";
    expect(
      decide(all, "GET", byTicket, "/task/by-ticket-id/KAN-1", (key) =>
        key === "workspaceId" ? "ws-1" : undefined,
      ),
    ).toEqual({ allowed: true });
    expect(decide(all, "GET", byTicket, "/task/by-ticket-id/KAN-1")).toEqual({
      allowed: false,
      reason: "workspace",
    });
  });
});

describe("openApiTemplate", () => {
  it("turns Hono route paths into OpenAPI templates", () => {
    expect(openApiTemplate("/api/task/status/:id", "/api")).toBe(
      "/task/status/{id}",
    );
    expect(
      openApiTemplate("/api/external-link/task/:taskId/:id{[a-z]+}", "/api"),
    ).toBe("/external-link/task/{taskId}/{id}");
  });
});

describe("APP_ROUTES", () => {
  // Upstream renames or removals would otherwise leave dead entries here.
  it("lists only routes that exist in the API", () => {
    const document = JSON.parse(
      readFileSync(
        new URL("../../../../docs/openapi.json", import.meta.url),
        "utf8",
      ),
    ) as { paths: Record<string, Record<string, unknown>> };
    const missing = Object.values(APP_ROUTES)
      .flat()
      .filter((route) => {
        const [method = "", path = ""] = route.split(" ");
        return !document.paths[path]?.[method.toLowerCase()];
      });
    expect(missing).toEqual([]);
  });

  it("lists each route once", () => {
    const routes = Object.values(APP_ROUTES).flat();
    expect(new Set(routes).size).toBe(routes.length);
  });
});
