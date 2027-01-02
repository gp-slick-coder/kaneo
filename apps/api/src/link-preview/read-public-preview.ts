import { getGithubApp } from "../plugins/github/utils/github-app";
import type { GithubItemRef } from "./parse-github-url";
import {
  noteFailedRequest,
  noteRateLimit,
  previewsPaused,
} from "./rate-reserve";
import { readGithubItem } from "./read-github-item";

// A suspended or removed installation fails for every repository, so try a few.
const MAX_INSTALLATIONS = 3;

// Refused for this installation, not for the item: it got no token (which is
// only requested along with the first call), or it is suspended or rate limited.
function isRefused(error: unknown) {
  const { status, request } = error as {
    status?: number;
    request?: { url?: string };
  };
  return (
    Boolean(request?.url?.endsWith("/access_tokens")) ||
    [401, 403, 429].includes(status ?? 0)
  );
}

/**
 * An item of a repository nobody connected here. An installation can also read
 * private repositories that no project is allowed to show, so nothing is
 * returned unless GitHub says the repository is public.
 *
 * Null means there is no preview, undefined that no installation could ask.
 */
export async function readPublicPreview(
  installationIds: number[],
  { owner, repo, number }: GithubItemRef,
) {
  const app = getGithubApp(true);
  if (!app) return undefined;

  const usable = installationIds.filter((id) => !previewsPaused(id));
  let asked = false;
  for (const installationId of usable.slice(0, MAX_INSTALLATIONS)) {
    try {
      const octokit = await app.getInstallationOctokit(installationId);
      const { data: repository, headers } = await octokit.rest.repos.get({
        owner,
        repo,
        request: { timeout: 10_000 },
      });
      noteRateLimit(installationId, headers);
      if (
        repository.private !== false ||
        (repository.visibility ?? "public") !== "public"
      ) {
        return null;
      }
      return await readGithubItem(octokit, installationId, {
        owner: repository.owner.login,
        repo: repository.name,
        number,
      });
    } catch (error) {
      noteFailedRequest(installationId, error);
      if (isRefused(error)) continue;
      // GitHub has no such public item; another installation would not either.
      const status = (error as { status?: number }).status;
      if (status === 404 || status === 410) return null;
      asked = true;
    }
  }

  return asked ? null : undefined;
}
