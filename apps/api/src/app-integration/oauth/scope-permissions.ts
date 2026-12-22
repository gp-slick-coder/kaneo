import type { Context } from "hono";
import type { PermissionMap } from "../../utils/role-permissions";
import type { AppGrant } from "./app-grant";
import type { AppScope } from "./scopes";

// The most each scope may do in Kaneo's permission vocabulary. Route checks
// (requireWorkspacePermission) treat the union like an API key's permissions,
// so an app never gets more than its scopes allow, whatever route it reaches.
// The user's own role still applies on top.
export const SCOPE_PERMISSIONS: Record<AppScope, PermissionMap> = {
  "tasks:read": {
    workspace: ["read"],
    project: ["read"],
    task: ["read"],
    label: ["read"],
  },
  // No task deletion; creating labels lets apps tag tasks with new labels.
  "tasks:write": {
    project: ["read"],
    task: ["create", "read", "update", "assign"],
    label: ["create", "read"],
  },
  // Comment routes require task:update, so this scope relies on the route
  // allowlist to keep it from editing tasks.
  "comments:write": { project: ["read"], task: ["read", "update"] },
  "webhooks:write": {},
};

export function scopePermissions(scopes: readonly AppScope[]): PermissionMap {
  const merged: Record<string, Set<string>> = {};
  for (const scope of scopes)
    for (const [resource, actions] of Object.entries(SCOPE_PERMISSIONS[scope]))
      for (const action of actions)
        (merged[resource] ??= new Set()).add(action);
  return Object.fromEntries(
    Object.entries(merged).map(([resource, actions]) => [
      resource,
      [...actions],
    ]),
  );
}

/** Permission cap of an app token request, or null for other callers. */
export function appGrantPermissions(c: Context): PermissionMap | null {
  const grant = c.get("appGrant") as AppGrant | undefined;
  return grant ? scopePermissions(grant.scopes) : null;
}
