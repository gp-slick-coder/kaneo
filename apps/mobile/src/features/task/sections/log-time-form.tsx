import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { Calendar } from "@/components/pickers";
import { Txt } from "@/components/text";
import { Button, Touch } from "@/components/ui";
import type { TimeEntry } from "@/lib/api/types";
import { formatDate, type Day } from "@/lib/format";
import { font, useColors } from "@/theme";

import { TextFieldBare } from "./text-field-bare";
import { initialEntry } from "./initial-entry";

export function LogTimeForm({
  ticket,
  title,
  entry,
  onSave,
}: {
  ticket: string;
  title: string;
  entry: TimeEntry | null;
  onSave: (start: Date, minutes: number, note: string) => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const [initial] = useState(() => initialEntry(entry));
  const [hours, setHours] = useState(initial.hours);
  const [minutes, setMinutes] = useState(initial.minutes);
  const [day, setDay] = useState<Day>(initial.day);
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState(entry?.description ?? "");

  const total = (Number(hours) || 0) * 60 + (Number(minutes) || 0);
  const label = Number(hours)
    ? t("mobile:taskDetail.time.durationHoursMinutes", {
        hours: Number(hours),
        minutes: Number(minutes) || 0,
      })
    : t("mobile:taskDetail.time.durationMinutes", {
        minutes: Number(minutes) || 0,
      });
  const numberInput = (
    value: string,
    set: (v: string) => void,
    unit: string,
  ) => (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
      <TextFieldBare
        value={value}
        onChange={(v) => set(v.replace(/\D/g, "").slice(0, 3))}
      />
      <Txt variant="body" tone="muted">
        {unit}
      </Txt>
    </View>
  );
  const dayIso = new Date(day.y, day.m, day.d).toISOString();

  if (picking) {
    return (
      <Calendar
        value={dayIso}
        onPick={(d) => {
          setDay(d);
          setPicking(false);
        }}
      />
    );
  }

  return (
    <>
      <View
        style={{
          paddingHorizontal: 20,
          marginTop: -8,
          paddingBottom: 16,
          flexDirection: "row",
          gap: 8,
        }}
      >
        <Txt variant="mono" tone="muted">
          {ticket}
        </Txt>
        <Txt variant="meta" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Txt>
      </View>
      <View style={{ paddingHorizontal: 20, paddingBottom: 12, gap: 16 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            paddingVertical: 14,
            borderRadius: 12,
            backgroundColor: c.input,
          }}
        >
          {numberInput(hours, setHours, t("mobile:taskDetail.time.hoursUnit"))}
          {numberInput(
            minutes,
            setMinutes,
            t("mobile:taskDetail.time.minutesUnit"),
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[15, 30, 60, 120].map((m) => (
            <Button
              key={m}
              label={
                m < 60
                  ? t("mobile:taskDetail.time.chipMinutes", { count: m })
                  : t("mobile:taskDetail.time.chipHours", { count: m / 60 })
              }
              kind="secondary"
              size="sm"
              grow
              onPress={() => {
                setHours(String(Math.floor(m / 60)));
                setMinutes(String(m % 60));
              }}
            />
          ))}
        </View>
        <View
          style={{
            borderRadius: 12,
            borderWidth: 1,
            borderColor: c.hairline,
            overflow: "hidden",
          }}
        >
          <Touch
            onPress={() => setPicking(true)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              height: 48,
              paddingHorizontal: 14,
              borderBottomWidth: 1,
              borderBottomColor: c.divider,
            }}
          >
            <Txt variant="body" tone="muted">
              {t("mobile:taskDetail.time.date")}
            </Txt>
            <Txt variant="body">{formatDate(dayIso)}</Txt>
          </Touch>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t("mobile:taskDetail.time.notePlaceholder")}
            placeholderTextColor={c.placeholder}
            selectionColor={c.ink}
            maxLength={500}
            style={{
              fontFamily: font.regular,
              fontSize: 15,
              color: c.ink,
              minHeight: 48,
              paddingHorizontal: 14,
              paddingVertical: 14,
            }}
          />
        </View>
        <Button
          label={
            entry
              ? t("mobile:common.save")
              : t("mobile:taskDetail.time.logDuration", { duration: label })
          }
          disabled={total <= 0}
          onPress={() => {
            const base = entry ? new Date(entry.startTime) : new Date();
            const start = new Date(
              day.y,
              day.m,
              day.d,
              base.getHours(),
              base.getMinutes(),
            );
            // A new entry ends now at the latest, so it starts `total` minutes earlier.
            if (!entry)
              start.setTime(
                Math.min(start.getTime(), Date.now() - total * 60_000),
              );
            onSave(start, total, note.trim());
          }}
        />
      </View>
    </>
  );
}
