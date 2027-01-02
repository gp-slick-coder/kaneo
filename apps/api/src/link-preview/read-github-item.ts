import type { Octokit } from "octokit";
import { noteRateLimit } from "./rate-reserve";
import type { GithubPreview } from "./response";

const request = { timeout: 10_000 };

export async function readGithubItem(
  octokit: Octokit,
  installationId: number,
  { owner, repo, number }: { owner: string; repo: string; number: number },
): Promise<GithubPreview> {
  const { data: issue, headers } = await octokit.rest.issues.get({
    owner,
    repo,
    issue_number: number,
    request,
  });
  noteRateLimit(installationId, headers);

  const preview = {
    repository: `${owner}/${repo}`,
    number,
    title: issue.title,
    author: issue.user
      ? { login: issue.user.login, avatarUrl: issue.user.avatar_url }
      : null,
    createdAt: issue.created_at,
  };

  if (!issue.pull_request) {
    return {
      ...preview,
      kind: "issue",
      state: issue.state === "closed" ? "closed" : "open",
      changes: null,
    };
  }

  const { data: pull, headers: pullHeaders } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: number,
    request,
  });
  noteRateLimit(installationId, pullHeaders);

  return {
    ...preview,
    kind: "pull_request",
    state: pull.merged
      ? "merged"
      : pull.state === "closed"
        ? "closed"
        : pull.draft
          ? "draft"
          : "open",
    changes: {
      additions: pull.additions,
      deletions: pull.deletions,
      files: pull.changed_files,
    },
  };
}
