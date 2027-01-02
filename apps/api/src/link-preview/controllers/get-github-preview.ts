import { HTTPException } from "hono/http-exception";
import { findPreviewIntegrations } from "../find-preview-integrations";
import { parseGithubUrl } from "../parse-github-url";
import { cachedPreview } from "../preview-cache";
import { readConnectedPreview } from "../read-connected-preview";
import { readPublicPreview } from "../read-public-preview";
import type { GithubPreview } from "../response";

async function getGithubPreview({
  url,
  workspaceId,
  userId,
}: {
  url: string;
  workspaceId: string;
  userId: string;
}) {
  const ref = parseGithubUrl(url);
  if (!ref) {
    throw new HTTPException(400, {
      message: "Not a GitHub issue or pull request URL",
    });
  }

  // Looked up on every request, before any cached answer is used.
  const integrations = await findPreviewIntegrations(workspaceId, userId);
  const name = `${ref.owner}/${ref.repo}`.toLowerCase();
  const connected = integrations.filter(
    (config) =>
      `${config.repositoryOwner}/${config.repositoryName}`.toLowerCase() ===
      name,
  );

  let preview: GithubPreview | null | undefined = null;
  for (const config of connected) {
    preview = await cachedPreview(
      `connected:${config.installationId}:${config.repositoryId}:${ref.number}`,
      () => readConnectedPreview(config, ref),
    );
    if (preview) break;
  }
  // Public repositories need at least one connection to ask GitHub with.
  if (!connected.length && integrations.length) {
    const installationIds = [
      ...new Set(integrations.map((config) => config.installationId as number)),
    ];
    preview = await cachedPreview(`public:${name}:${ref.number}`, () =>
      readPublicPreview(installationIds, ref),
    );
  }

  // One answer for unknown, private and not connected.
  if (!preview) {
    throw new HTTPException(404, { message: "Preview not available" });
  }
  return preview;
}

export default getGithubPreview;
