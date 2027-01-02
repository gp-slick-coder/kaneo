import type { RefObject } from "react";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { GithubLinkPreview } from "./github-link-preview";
import { TaskLinkPreview } from "./task-link-preview";
import { useHoveredPreviewLink } from "./use-hovered-preview-link";

/** Hover cards for the GitHub and task links inside an editor. */
export function LinkPreviewLayer({
  containerRef,
  workspaceId,
  enabled,
}: {
  containerRef: RefObject<HTMLElement | null>;
  /** The task's workspace, when it may differ from the open one. */
  workspaceId?: string;
  /** Off where the text is not part of a workspace, as on public boards. */
  enabled: boolean;
}) {
  const { data: activeWorkspace } = useActiveWorkspace();
  const previewWorkspaceId = workspaceId ?? activeWorkspace?.id ?? "";
  const { hovered, close, keepOpen, closeSoon } = useHoveredPreviewLink(
    containerRef,
    enabled,
  );
  if (!hovered) return null;

  const popup = {
    anchor: hovered.anchor,
    onClose: close,
    onPointerEnter: keepOpen,
    onPointerLeave: closeSoon,
  };

  if (hovered.target.type === "task") {
    return <TaskLinkPreview {...popup} link={hovered.target.link} />;
  }
  return previewWorkspaceId ? (
    <GithubLinkPreview
      {...popup}
      workspaceId={previewWorkspaceId}
      link={hovered.target.link}
    />
  ) : null;
}
