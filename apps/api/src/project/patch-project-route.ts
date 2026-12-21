import { createRoute, errorResponse, jsonResponse } from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { projectSchema } from "./response";
import { projectParam, updateProjectBody } from "./schema";

export const patchProjectBody = updateProjectBody.partial();

// Partial counterpart to PUT /{id}. Integrations such as the MCP server change
// one field without reading the project first, so they cannot overwrite a
// parallel edit of another field.
export const patchProjectRoute = createRoute({
  method: "patch",
  operationId: "patchProject",
  path: "/{id}",
  tags: ["Projects"],
  summary: "Partially update project",
  description:
    "Change only the provided project fields. Omitted fields keep their stored value.",
  middleware: [
    workspaceAccess.fromProject(),
    requireWorkspacePermission({ project: ["update"] }),
  ] as const,
  request: {
    params: projectParam,
    body: {
      required: true,
      content: { "application/json": { schema: patchProjectBody } },
    },
  },
  responses: {
    200: jsonResponse("The updated project", projectSchema),
    400: errorResponse("Invalid body"),
    403: errorResponse(
      "No access to the project, missing project:update, or missing project:share when visibility changes",
    ),
    409: errorResponse("Another project in the workspace uses the new key"),
    404: errorResponse("Project not found"),
  },
});
