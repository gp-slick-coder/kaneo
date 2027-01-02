import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type getGithubPreview from "@/fetchers/link-preview/get-github-preview";
import { formatRelativeTime } from "@/lib/format";
import { getInitials } from "@/lib/get-initials";
import { GithubPreviewState } from "./github-preview-state";

type GithubPreviewDetails = Awaited<ReturnType<typeof getGithubPreview>>;

export function GithubPreviewCard({
  preview,
}: {
  preview: GithubPreviewDetails;
}) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language);

  return (
    <>
      <p className="font-medium leading-snug">{preview.title}</p>
      <p className="text-muted-foreground text-xs">
        {preview.repository} #{preview.number}
      </p>
      <div className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
        {preview.author && (
          <>
            <Avatar className="size-4">
              <AvatarImage src={preview.author.avatarUrl} alt="" />
              <AvatarFallback className="text-[8px]">
                {getInitials(preview.author.login)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate">{preview.author.login}</span>
            <span aria-hidden>·</span>
          </>
        )}
        <span className="shrink-0">
          {formatRelativeTime(preview.createdAt)}
        </span>
        {preview.changes && (
          <>
            <span aria-hidden>·</span>
            <span className="shrink-0 text-success-foreground">
              +{number.format(preview.changes.additions)}
            </span>
            <span className="shrink-0 text-destructive-foreground">
              −{number.format(preview.changes.deletions)}
            </span>
            <span aria-hidden>·</span>
            <span className="shrink-0">
              {t("tasks:linkPreview.files", { count: preview.changes.files })}
            </span>
          </>
        )}
      </div>
      <GithubPreviewState kind={preview.kind} state={preview.state} />
    </>
  );
}
