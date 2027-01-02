import { z } from "../openapi";

export const githubPreviewQuery = z.object({
  workspaceId: z.string().min(1).openapi({
    description: "The workspace whose GitHub connections are used.",
  }),
  url: z.string().min(1).max(2048).openapi({
    description:
      "A github.com issue or pull request URL, such as https://github.com/owner/repo/pull/12.",
  }),
});
