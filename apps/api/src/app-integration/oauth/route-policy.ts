import type { AppGrant } from "./app-grant";
import type { AppScope } from "./scopes";

type Rule = {
  methods: readonly string[];
  path: RegExp;
  scope: AppScope | "any";
  // Index of a path segment holding a workspace ID; it must be the grant's.
  workspaceSegment?: number;
  // A query parameter that must name the grant's workspace.
  workspaceQuery?: string;
};

const READ = ["GET"] as const;
const WRITE = ["POST", "PUT", "PATCH", "DELETE"] as const;

// App tokens reach only what an agent needs to work on tasks. Every route
// listed here resolves its workspace through validateWorkspaceAccess, which
// also rejects workspaces other than the grant's. Anything unlisted (account,
// sessions, API keys, admin, integrations, workspace settings) is refused.
const RULES: Rule[] = [
  { methods: READ, path: /^\/oauth\/connection$/, scope: "any" },
  {
    methods: [...READ, ...WRITE],
    path: /^\/app-webhook(\/.*)?$/,
    scope: "webhooks:write",
  },
  {
    methods: READ,
    path: /^\/task\/by-ticket-id\/[^/]+$/,
    scope: "tasks:read",
    workspaceQuery: "workspaceId",
  },
  { methods: READ, path: /^\/task(\/.*)?$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/task(\/.*)?$/, scope: "tasks:write" },
  { methods: READ, path: /^\/project(\/.*)?$/, scope: "tasks:read" },
  { methods: READ, path: /^\/column\/[^/]+$/, scope: "tasks:read" },
  { methods: READ, path: /^\/activity(\/.*)?$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/activity\/comment$/, scope: "comments:write" },
  { methods: READ, path: /^\/comment\/[^/]+$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/comment\/[^/]+$/, scope: "comments:write" },
  { methods: READ, path: /^\/label(\/.*)?$/, scope: "tasks:read" },
  // Labels on tasks only; renaming or deleting workspace labels is refused.
  { methods: ["POST"], path: /^\/label$/, scope: "tasks:write" },
  {
    methods: ["PUT", "DELETE"],
    path: /^\/label\/[^/]+\/task$/,
    scope: "tasks:write",
  },
  { methods: READ, path: /^\/task-relation(\/.*)?$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/task-relation(\/.*)?$/, scope: "tasks:write" },
  { methods: READ, path: /^\/custom-field(\/.*)?$/, scope: "tasks:read" },
  { methods: ["PUT"], path: /^\/custom-field\/value$/, scope: "tasks:write" },
  { methods: READ, path: /^\/time-entry(\/.*)?$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/time-entry(\/.*)?$/, scope: "tasks:write" },
  { methods: READ, path: /^\/external-link(\/.*)?$/, scope: "tasks:read" },
  { methods: WRITE, path: /^\/external-link(\/.*)?$/, scope: "tasks:write" },
  { methods: READ, path: /^\/search$/, scope: "tasks:read" },
  {
    methods: READ,
    path: /^\/workspace\/[^/]+(\/members|\/capabilities|\/project-access\/me)?$/,
    scope: "tasks:read",
    workspaceSegment: 1,
  },
];

export type RouteDecision =
  | { allowed: true }
  | { allowed: false; reason: "route" | "scope" | "workspace"; scope?: string };

/** `path` is relative to the API root, e.g. `/task/abc`. */
export function decideAppRoute(
  grant: Pick<AppGrant, "scopes" | "workspaceId">,
  method: string,
  path: string,
  query: (key: string) => string | undefined,
): RouteDecision {
  const rule = RULES.find(
    (candidate) =>
      candidate.methods.includes(method) && candidate.path.test(path),
  );
  if (!rule) return { allowed: false, reason: "route" };
  if (rule.scope !== "any" && !grant.scopes.includes(rule.scope))
    return { allowed: false, reason: "scope", scope: rule.scope };
  if (
    rule.workspaceSegment !== undefined &&
    decodeURIComponent(path.split("/")[rule.workspaceSegment + 1] ?? "") !==
      grant.workspaceId
  )
    return { allowed: false, reason: "workspace" };
  if (
    rule.workspaceQuery !== undefined &&
    query(rule.workspaceQuery) !== grant.workspaceId
  )
    return { allowed: false, reason: "workspace" };
  return { allowed: true };
}
