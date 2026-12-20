import { useTranslation } from "react-i18next";
import { Sheet } from "@/components/sheet";
import type { TimeEntry } from "@/lib/api/types";

import { LogTimeForm } from "./log-time-form";

export function LogTimeSheet({
  visible,
  onClose,
  ticket,
  title,
  entry,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  ticket: string;
  title: string;
  entry: TimeEntry | null;
  onSave: (start: Date, minutes: number, note: string) => void;
}) {
  const { t } = useTranslation(["mobile"]);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={
        entry
          ? t("mobile:taskDetail.time.editEntry")
          : t("mobile:taskDetail.time.log")
      }
    >
      <LogTimeForm
        ticket={ticket}
        title={title}
        entry={entry}
        onSave={(start, minutes, note) => {
          onSave(start, minutes, note);
          onClose();
        }}
      />
    </Sheet>
  );
}
