import { CalendarPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { formatDateMedium, formatDateTime } from "@/lib/format";
import { taskChipClass } from "./task-chip-class";

type CreatedDateChipProps = {
  createdAt: string;
};

export function CreatedDateChip({ createdAt }: CreatedDateChipProps) {
  const { t } = useTranslation();
  const date = formatDateMedium(createdAt);
  if (!date) return null;

  const label = t("tasks:created.fullDate", {
    date: formatDateTime(createdAt),
  });

  return (
    <span
      title={label}
      className={cn(
        taskChipClass,
        "cursor-[inherit] hover:border-chip-border hover:bg-transparent",
      )}
    >
      <CalendarPlus aria-hidden="true" className="text-chip-icon" />
      <span className="sr-only">{label}</span>
      <time dateTime={createdAt} aria-hidden="true">
        {date}
      </time>
    </span>
  );
}
