import type { TaskLink } from "./parse-task-url";
import { PreviewPopup, type PreviewPopupProps } from "./preview-popup";
import { hoverCardQueryOptions } from "./preview-query-options";
import { TaskPreviewCard } from "./task-preview-card";
import { useTaskPreview } from "./use-task-preview";

export function TaskLinkPreview({
  link,
  ...popup
}: PreviewPopupProps & { link: TaskLink }) {
  const { preview } = useTaskPreview(link, hoverCardQueryOptions);
  if (!preview) return null;

  return (
    <PreviewPopup {...popup} className="kaneo-issue-link-preview gap-0">
      <TaskPreviewCard preview={preview} />
    </PreviewPopup>
  );
}
