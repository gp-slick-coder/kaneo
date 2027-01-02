import { GithubPreviewCard } from "./github-preview-card";
import type { GithubLink } from "./parse-github-url";
import { PreviewPopup, type PreviewPopupProps } from "./preview-popup";
import { useGithubPreview } from "./use-github-preview";

export function GithubLinkPreview({
  workspaceId,
  link,
  ...popup
}: PreviewPopupProps & { workspaceId: string; link: GithubLink }) {
  const preview = useGithubPreview(workspaceId, link);
  if (!preview) return null;

  return (
    <PreviewPopup {...popup}>
      <GithubPreviewCard preview={preview} />
    </PreviewPopup>
  );
}
