import type { GitHubConfig } from "../plugins/github/config";
import { getVerifiedInstallationOctokit } from "../plugins/github/utils/github-app";
import type { GithubItemRef } from "./parse-github-url";
import { noteFailedRequest, previewsPaused } from "./rate-reserve";
import { readGithubItem } from "./read-github-item";

/** An item of a repository that is connected to a project. */
export async function readConnectedPreview(
  config: GitHubConfig,
  { number }: GithubItemRef,
) {
  const installationId = config.installationId as number;
  if (previewsPaused(installationId)) return null;
  try {
    // Bounded client: no retries, and no redirects, so a transferred issue
    // cannot lead into a repository that was never authorized here.
    const octokit = await getVerifiedInstallationOctokit(config, true);
    return await readGithubItem(octokit, installationId, {
      owner: config.repositoryOwner,
      repo: config.repositoryName,
      number,
    });
  } catch (error) {
    noteFailedRequest(installationId, error);
    return null;
  }
}
