import { History } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function CreateTaskDraftNotice({
  onDiscard,
}: {
  onDiscard: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-md border border-border bg-muted/40 py-1 pr-1 pl-3 text-sm text-muted-foreground"
    >
      <History aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="mr-auto">
        {t("common:modals.createTask.draftRestored")}
      </span>
      <Button type="button" variant="ghost" size="sm" onClick={onDiscard}>
        {t("common:modals.createTask.discardDraft")}
      </Button>
    </div>
  );
}
