import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../../openapi";
import { requireWorkspacePermission } from "../../utils/require-workspace-permission";
import { requireUserSession } from "../../utils/require-user-session";
import { workspaceAccess } from "../../utils/workspace-access-middleware";
import { deleteAppConnection } from "./delete-connection";
import { listUserAppConnections } from "./list-user-connections";
import { listWorkspaceAppConnections } from "./list-workspace-connections";
import {
  connectionIdParam,
  userAppConnectionSchema,
  workspaceAppConnectionSchema,
  workspaceConnectionParam,
} from "./schemas";

// Managing connections is for people in the web app: neither API keys nor
// app tokens may list or end them (app tokens are refused by route-policy.ts,
// API keys by requireUserSession).
const tag = "OAuth apps";
const sessionRequired = errorResponse(
  "Requires a user session; API keys and app tokens are refused",
);
const workspaceAdmin = [
  requireUserSession,
  workspaceAccess.fromParam("workspaceId"),
  requireWorkspacePermission({ workspace: ["manage_settings"] }),
];

const listOwnRoute = createRoute({
  method: "get",
  operationId: "listMyAppConnections",
  path: "/oauth/grants",
  tags: [tag],
  summary: "List my app connections",
  description:
    "The OAuth apps the signed-in user approved, one entry per workspace, with their scopes.",
  middleware: [requireUserSession] as const,
  responses: {
    200: jsonResponse("Connections", z.array(userAppConnectionSchema)),
    403: sessionRequired,
  },
});

const deleteOwnRoute = createRoute({
  method: "delete",
  operationId: "deleteMyAppConnection",
  path: "/oauth/grants/{id}",
  tags: [tag],
  summary: "Disconnect my app",
  description:
    "End one of the signed-in user's app connections. Its tokens stop working at once and the webhook subscriptions it created are deleted; the app needs new consent to connect again.",
  middleware: [requireUserSession] as const,
  request: { params: connectionIdParam },
  responses: {
    204: { description: "Disconnected" },
    403: sessionRequired,
    404: errorResponse("No such connection of the user"),
  },
});

const listWorkspaceRoute = createRoute({
  method: "get",
  operationId: "listWorkspaceAppConnections",
  path: "/workspace/{workspaceId}/app-connections",
  tags: [tag],
  summary: "List workspace app connections",
  description:
    "Every OAuth app connected to the workspace, with the member it acts as and its scopes. Requires workspace:manage_settings.",
  middleware: workspaceAdmin,
  request: { params: z.object({ workspaceId: z.string() }) },
  responses: {
    200: jsonResponse("Connections", z.array(workspaceAppConnectionSchema)),
    403: errorResponse(
      "Missing workspace:manage_settings, or not a user session",
    ),
    404: errorResponse("Workspace not found"),
  },
});

const deleteWorkspaceRoute = createRoute({
  method: "delete",
  operationId: "deleteWorkspaceAppConnection",
  path: "/workspace/{workspaceId}/app-connections/{id}",
  tags: [tag],
  summary: "Disconnect workspace app",
  description:
    "End any member's app connection in the workspace. Its tokens stop working at once and the webhook subscriptions it created are deleted. Requires workspace:manage_settings.",
  middleware: workspaceAdmin,
  request: { params: workspaceConnectionParam },
  responses: {
    204: { description: "Disconnected" },
    403: errorResponse(
      "Missing workspace:manage_settings, or not a user session",
    ),
    404: errorResponse("Workspace or connection not found"),
  },
});

const appConnectionRoutes = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listOwnRoute, async (c) =>
    c.json(await listUserAppConnections(c.get("userId")), 200),
  )
  .openapi(deleteOwnRoute, async (c) => {
    await deleteAppConnection(c.req.valid("param").id, {
      userId: c.get("userId"),
    });
    return c.body(null, 204);
  })
  .openapi(listWorkspaceRoute, async (c) =>
    c.json(await listWorkspaceAppConnections(c.get("workspaceId")), 200),
  )
  .openapi(deleteWorkspaceRoute, async (c) => {
    await deleteAppConnection(c.req.valid("param").id, {
      workspaceId: c.get("workspaceId"),
    });
    return c.body(null, 204);
  });

export default appConnectionRoutes;
