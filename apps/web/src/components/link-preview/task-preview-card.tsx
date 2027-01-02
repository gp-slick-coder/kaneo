import { useTranslation } from "react-i18next";
import type { TaskPreviewDetails } from "./use-task-preview";

export function TaskPreviewCard({ preview }: { preview: TaskPreviewDetails }) {
  const { t } = useTranslation();

  return (
    <>
      <div className="kaneo-issue-link-preview-top">
        <span className="kaneo-issue-link-preview-key">
          {preview.ticketId || t("tasks:entity.task")}
        </span>
        <span className="kaneo-issue-link-preview-assignee">
          {preview.assignee || t("tasks:assignee.unassigned")}
        </span>
      </div>
      <p className="kaneo-issue-link-preview-title">{preview.title}</p>
      <div className="kaneo-issue-link-preview-meta">
        <span>{preview.status}</span>
        <span>·</span>
        <span>{preview.priority}</span>
      </div>
    </>
  );
}
