import type { AppGrant } from "./app-grant";
import type { AppScope } from "./scopes";

// App tokens reach exactly these routes, written as "<METHOD> <OpenAPI path
// template>" and compared with the template of the route that will handle
// the request. A route upstream adds later is refused until it is listed
// here. Every listed route resolves its workspace through
// validateWorkspaceAccess, which rejects workspaces other than the grant's,
// and route permissions are additionally capped by scope-permissions.ts.
export const APP_ROUTES: Record<AppScope | "any", readonly string[]> = {
  any: ["GET /oauth/connection"],
  "tasks:read": [
    "GET /asset/{id}",
    "GET /project",
    "GET /project/{id}",
    "GET /column/{projectId}",
    "GET /task/assigned",
    "GET /task/tasks/{projectId}",
    "GET /task/by-ticket-id/{ticketId}",
    "GET /task/{id}",
    "GET /task/{id}/description",
    "GET /activity/{taskId}",
    "GET /comment/{taskId}",
    "GET /label/task/{taskId}",
    "GET /label/workspace/{workspaceId}",
    "GET /label/{id}",
    "GET /task-relation/{taskId}",
    "GET /task-relation/project/{projectId}",
    "GET /custom-field/project/{projectId}",
    "GET /custom-field/project/{projectId}/values",
    "GET /custom-field/task/{taskId}",
    "GET /time-entry/task/{taskId}",
    "GET /time-entry/{id}",
    "GET /external-link/task/{taskId}",
    "GET /search",
    "GET /workspace/{workspaceId}",
    "GET /workspace/{workspaceId}/members",
    "GET /workspace/{workspaceId}/capabilities",
    "GET /workspace/{workspaceId}/project-access/me",
  ],
  // Creating and changing single tasks. Deleting, bulk edits, imports,
  // moves between projects and uploads are deliberately left out.
  "tasks:write": [
    "POST /task/{projectId}",
    "PUT /task/{id}",
    "PATCH /task/{id}",
    "PUT /task/status/{id}",
    "PUT /task/priority/{id}",
    "PUT /task/assignee/{id}",
    "PUT /task/due-date/{id}",
    "PUT /task/title/{id}",
    "PUT /task/description/{id}",
    "POST /label",
    "PUT /label/{id}/task",
    "DELETE /label/{id}/task",
    "POST /task-relation",
    "DELETE /task-relation/{id}",
    "PUT /custom-field/value",
    "POST /time-entry",
    "PUT /time-entry/{id}",
    "POST /external-link/task/{taskId}",
    "PATCH /external-link/task/{taskId}/{id}",
    "DELETE /external-link/task/{taskId}/{id}",
  ],
  "comments:write": [
    "POST /comment/{taskId}",
    "PUT /comment/{id}",
    "DELETE /comment/{id}",
    "POST /activity/comment",
    "PUT /activity/comment",
    "DELETE /activity/comment",
  ],
  "webhooks:write": [
    "POST /app-webhook",
    "GET /app-webhook",
    "DELETE /app-webhook/{id}",
    "GET /app-webhook/{id}/deliveries",
  ],
};

// Routes that name their workspace in a query parameter instead of a path.
const WORKSPACE_QUERY: Record<string, string> = {
  "GET /task/by-ticket-id/{ticketId}": "workspaceId",
};

const SCOPE_BY_ROUTE = new Map<string, AppScope | "any">(
  Object.entries(APP_ROUTES).flatMap(([scope, routes]) =>
    routes.map((route) => [route, scope as AppScope | "any"] as const),
  ),
);

export type RouteDecision =
  | { allowed: true }
  | { allowed: false; reason: "route" | "scope" | "workspace"; scope?: string };

/**
 * `template` is the OpenAPI path of the handling route relative to the API
 * root (e.g. `/task/{id}`), or null when no route handles the request;
 * `path` is the requested path, e.g. `/task/abc`.
 */
export function decideAppRoute(
  grant: Pick<AppGrant, "scopes" | "workspaceId">,
  method: string,
  template: string | null,
  path: string,
  query: (key: string) => string | undefined,
): RouteDecision {
  const route = `${method} ${template}`;
  const scope = template ? SCOPE_BY_ROUTE.get(route) : undefined;
  if (!scope) return { allowed: false, reason: "route" };
  if (scope !== "any" && !grant.scopes.includes(scope))
    return { allowed: false, reason: "scope", scope };
  const workspaceId =
    pathParams(template as string, path).workspaceId ??
    (WORKSPACE_QUERY[route] ? (query(WORKSPACE_QUERY[route]) ?? "") : null);
  if (workspaceId !== null && workspaceId !== grant.workspaceId)
    return { allowed: false, reason: "workspace" };
  return { allowed: true };
}

/** Converts a Hono route path (`/api/task/:id`) to an OpenAPI template. */
export function openApiTemplate(honoPath: string, prefix = ""): string {
  return honoPath
    .slice(honoPath.startsWith(prefix) ? prefix.length : 0)
    .replace(/:([A-Za-z0-9_]+)(\{[^}]*\})?/g, "{$1}");
}

function pathParams(template: string, path: string): Record<string, string> {
  const names = template.split("/");
  const values = path.split("/");
  const params: Record<string, string> = {};
  names.forEach((name, index) => {
    const match = /^\{(.+)\}$/.exec(name);
    const value = values[index];
    if (!match?.[1] || value === undefined) return;
    try {
      params[match[1]] = decodeURIComponent(value);
    } catch {
      params[match[1]] = value;
    }
  });
  return params;
}
