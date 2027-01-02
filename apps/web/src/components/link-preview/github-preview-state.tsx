import { CircleCheck, CircleDot } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PullRequestStatusIcon } from "@/components/task/task-pull-requests/pull-request-status-icon";
import {
  type PullRequestStatus,
  pullRequestStatusLabels,
} from "@/lib/pull-request";

export function GithubPreviewState({
  kind,
  state,
}: {
  kind: "issue" | "pull_request";
  state: PullRequestStatus;
}) {
  const { t } = useTranslation();

  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium text-xs">
      {kind === "pull_request" ? (
        <PullRequestStatusIcon status={state} />
      ) : state === "closed" ? (
        <CircleCheck
          aria-hidden
          className="size-3 text-violet-600 dark:text-violet-400"
        />
      ) : (
        <CircleDot aria-hidden className="size-3 text-success-foreground" />
      )}
      {t(pullRequestStatusLabels[state])}
    </span>
  );
}
