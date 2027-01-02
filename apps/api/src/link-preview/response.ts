import { z } from "../openapi";

export const githubPreviewSchema = z
  .object({
    kind: z.enum(["issue", "pull_request"]),
    repository: z.string().openapi({ description: "`owner/name`." }),
    number: z.number().int(),
    title: z.string(),
    state: z.enum(["open", "draft", "merged", "closed"]),
    author: z.object({ login: z.string(), avatarUrl: z.string() }).nullable(),
    createdAt: z.string().openapi({ format: "date-time" }),
    changes: z
      .object({
        additions: z.number().int(),
        deletions: z.number().int(),
        files: z.number().int(),
      })
      .nullable()
      .openapi({ description: "Null for issues." }),
  })
  .openapi("GitHubLinkPreview");

export type GithubPreview = z.infer<typeof githubPreviewSchema>;
