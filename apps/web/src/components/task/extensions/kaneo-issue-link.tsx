import {
  isValidUrl,
  KaneoIssueLink as KaneoIssueLinkNode,
} from "@kaneo/editor";
import type { NodeViewProps } from "@tiptap/react";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/preview-card";
import { getInstancePath } from "@/components/link-preview/get-instance-path";
import { TaskPreviewCard } from "@/components/link-preview/task-preview-card";
import { useTaskPreview } from "@/components/link-preview/use-task-preview";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";

function parseTaskIdFromUrl(url: string) {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(
      /\/dashboard\/workspace\/[^/]+\/project\/[^/]+\/task\/([^/]+)(?:\/|$)/i,
    );
    return match?.[1] ?? "";
  } catch {
    return "";
  }
}

function KaneoIssueLinkView({ node }: NodeViewProps) {
  const { t } = useTranslation();
  const issueKey = String(node.attrs.issueKey || "");
  const taskIdAttr = String(node.attrs.taskId || "");
  const url = String(node.attrs.url || "");
  // Visitors of a public board may not read tasks, and the refusal would send
  // them to sign-in.
  const { user } = useAuth();
  const taskId = user ? taskIdAttr || parseTaskIdFromUrl(url) : "";
  const { task, preview, isUnavailable } = useTaskPreview(
    taskId ? { taskId } : null,
  );

  // A visitor's link, or one elsewhere that Kaneo knows nothing about, such as
  // a Linear issue. A task ID that loads wins over the host, which may have been renamed.
  if (!taskId || (isUnavailable && getInstancePath(url) === null)) {
    return (
      <NodeViewWrapper as="span" className="kaneo-issue-link-node">
        <a
          href={isValidUrl(url) ? url : undefined}
          target="_blank"
          rel="noopener noreferrer"
        >
          {url}
        </a>
      </NodeViewWrapper>
    );
  }

  const resolvedIssueKey = issueKey || preview?.ticketId || "";
  const title = task?.title || issueKey || t("tasks:entity.task");
  const resolvedHref = task
    ? `/dashboard/workspace/${task.workspaceId}/project/${task.projectId}/task/${task.id}`
    : url;
  const isInternal = resolvedHref.startsWith("/");
  const href = isInternal || isValidUrl(resolvedHref) ? resolvedHref : "";
  const chip = (
    <a
      href={href || undefined}
      target={isInternal ? undefined : "_blank"}
      rel={isInternal ? undefined : "noopener noreferrer"}
      className="kaneo-issue-link-chip"
    >
      {resolvedIssueKey ? (
        <span className="kaneo-issue-link-key">{resolvedIssueKey}</span>
      ) : null}
      <span className="kaneo-issue-link-title">{title}</span>
    </a>
  );

  return (
    <NodeViewWrapper as="span" className="kaneo-issue-link-node">
      {preview ? (
        <HoverCard openDelay={160} closeDelay={120}>
          <HoverCardTrigger asChild>{chip}</HoverCardTrigger>
          <HoverCardContent
            side="top"
            align="start"
            sideOffset={8}
            className="kaneo-issue-link-preview"
          >
            <TaskPreviewCard preview={preview} />
          </HoverCardContent>
        </HoverCard>
      ) : (
        chip
      )}
    </NodeViewWrapper>
  );
}

export const KaneoIssueLink = KaneoIssueLinkNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(KaneoIssueLinkView);
  },
});
