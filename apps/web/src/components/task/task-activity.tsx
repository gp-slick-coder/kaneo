import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Activity from "@/components/activity";
import CommentInput from "@/components/activity/comment-input";
import { isCommentActivity } from "@/components/activity/utils";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/components/ui/timeline";
import useGetActivitiesByTaskId from "@/hooks/queries/activity/use-get-activities-by-task-id";
import { cn } from "@/lib/cn";
import { foldActivities } from "./fold-activities";

type TaskActivityProps = {
  taskId: string;
  projectId: string;
  workspaceId?: string;
  className?: string;
};

export function TaskActivity({
  taskId,
  projectId,
  workspaceId,
  className,
}: TaskActivityProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: newestFirst = [] } = useGetActivitiesByTaskId(taskId);
  const activities = [...newestFirst].reverse();
  const timelineId = useId();
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  // Tied to the task so opening another task starts folded again.
  const expanded = expandedTaskId === taskId;
  const { visible, hiddenCount } = foldActivities(activities, {
    expanded,
    isComment: isCommentActivity,
  });

  return (
    <section
      aria-label={t("tasks:detail.activity")}
      className={cn("flex flex-col gap-1", className)}
    >
      <h2 className="flex h-7 items-center pb-1 font-medium text-[13px] text-foreground">
        {t("tasks:detail.activity")}
      </h2>

      {hiddenCount > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="self-start text-muted-foreground"
          aria-expanded={expanded}
          aria-controls={timelineId}
          onClick={() => setExpandedTaskId(expanded ? null : taskId)}
        >
          {expanded
            ? t("tasks:detail.showLessActivity")
            : t("tasks:detail.showMoreActivity", { count: hiddenCount })}
        </Button>
      )}

      {activities.length > 0 ? (
        <Timeline id={timelineId}>
          {visible.map(({ item: activity, index }) => (
            <Activity key={activity.id} activity={activity} step={index + 1} />
          ))}
        </Timeline>
      ) : (
        <p className="px-2 py-1 text-muted-foreground text-xs">
          {t("tasks:detail.noActivity")}
        </p>
      )}

      {user?.id && (
        <div className="pt-2">
          <CommentInput
            taskId={taskId}
            projectId={projectId}
            workspaceId={workspaceId}
          />
        </div>
      )}
    </section>
  );
}
