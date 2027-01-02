import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import getGithubPreview from "./controllers/get-github-preview";
import { githubPreviewSchema } from "./response";
import { githubPreviewQuery } from "./schema";

const getGithubPreviewRoute = createRoute({
  method: "get",
  operationId: "getGithubLinkPreview",
  path: "/github",
  tags: ["Link Previews"],
  summary: "Preview a GitHub link",
  description:
    "Get the details of a GitHub issue or pull request. Works for repositories connected to a project you can access and, as long as the workspace has one such connection, for public repositories.",
  middleware: [
    workspaceAccess.fromQuery(),
    requireWorkspacePermission({ task: ["read"] }),
  ] as const,
  request: { query: githubPreviewQuery },
  responses: {
    200: jsonResponse("The issue or pull request", githubPreviewSchema),
    400: errorResponse("Not a GitHub issue or pull request URL"),
    403: errorResponse("Missing read permission"),
    404: errorResponse("No preview is available for this link"),
  },
});

const linkPreview = apiRouter<
  BaseVariables & { workspaceId: string }
>().openapi(getGithubPreviewRoute, async (c) => {
  const { workspaceId, url } = c.req.valid("query");

  return c.json(
    await getGithubPreview({ url, workspaceId, userId: c.get("userId") }),
    200,
  );
});

export default linkPreview;
