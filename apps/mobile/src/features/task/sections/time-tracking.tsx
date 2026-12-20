import { Play } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Avatar } from "@/components/avatar";
import { Txt } from "@/components/text";
import { Button, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { TimeEntry } from "@/lib/api/types";
import { formatClock, formatDateTime, formatDuration } from "@/lib/format";
import { useAction } from "@/lib/query";
import { font, useColors } from "@/theme";

import { entrySeconds } from "../use-task";
import { LogTimeSheet } from "./log-time-sheet";
import { SectionTitle } from "./section-title";

export function TimeTracking({
  taskId,
  ticket,
  title,
  entries,
  currentUserId,
}: {
  taskId: string;
  ticket: string;
  title: string;
  entries: TimeEntry[];
  currentUserId: string;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const { run } = useAction();
  const [now, setNow] = useState(() => Date.now());
  const [logging, setLogging] = useState<TimeEntry | "new" | null>(null);
  const running = entries.find((e) => !e.endTime && e.userId === currentUserId);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const total = entries.reduce((sum, e) => sum + entrySeconds(e, now), 0);

  return (
    <View style={{ gap: 10 }}>
      <SectionTitle
        title={t("mobile:taskDetail.time.title")}
        count={
          total
            ? t("mobile:taskDetail.time.total", {
                duration: formatDuration(total),
              })
            : undefined
        }
        trailing={
          <Touch onPress={() => setLogging("new")} hitSlop={8}>
            <Txt variant="meta" weight="medium" tone="muted">
              {t("mobile:taskDetail.time.log")}
            </Txt>
          </Touch>
        }
      />
      {running ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            height: 52,
            paddingLeft: 14,
            paddingRight: 6,
            borderRadius: 12,
            backgroundColor: c.primary,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: c.dangerRing,
            }}
          />
          <Txt
            style={{
              fontFamily: font.monoMedium,
              fontSize: 18,
              lineHeight: 22,
              flex: 1,
            }}
            color={c.onPrimary}
          >
            {formatClock(entrySeconds(running, now))}
          </Txt>
          <Touch
            onPress={() =>
              run(() =>
                api.updateTimeEntry(running.id, {
                  startTime: running.startTime,
                  endTime: new Date().toISOString(),
                }),
              )
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              height: 40,
              paddingHorizontal: 14,
              borderRadius: 9,
              backgroundColor: c.onPrimary + "1F",
            }}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: c.onPrimary,
              }}
            />
            <Txt variant="meta" weight="medium" color={c.onPrimary}>
              {t("mobile:taskDetail.time.stop")}
            </Txt>
          </Touch>
        </View>
      ) : (
        <Button
          label={t("mobile:taskDetail.time.start")}
          kind="secondary"
          size="md"
          icon={<Play size={14} color={c.ink} strokeWidth={2} />}
          onPress={() =>
            run(() =>
              api.createTimeEntry({
                taskId,
                startTime: new Date().toISOString(),
              }),
            )
          }
          style={{ alignSelf: "flex-start" }}
        />
      )}
      {entries.map((e) => {
        const mine = e.userId === currentUserId;
        return (
          <Touch
            key={e.id}
            disabled={!mine || !e.endTime}
            onPress={() => setLogging(e)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 36,
            }}
          >
            <Avatar
              name={e.userName ?? t("mobile:taskDetail.someone")}
              size={20}
            />
            <View style={{ flex: 1 }}>
              <Txt variant="bodySm" tone="body" numberOfLines={1}>
                {e.endTime
                  ? formatDateTime(e.startTime)
                  : t("mobile:taskDetail.time.running", {
                      time: formatDateTime(e.startTime),
                    })}
              </Txt>
              {e.description ? (
                <Txt variant="caption" tone="muted" numberOfLines={2}>
                  {e.description}
                </Txt>
              ) : null}
            </View>
            <Txt variant="monoMd" tone="muted" style={{ fontSize: 12 }}>
              {formatDuration(entrySeconds(e, now))}
            </Txt>
          </Touch>
        );
      })}
      <LogTimeSheet
        visible={!!logging}
        onClose={() => setLogging(null)}
        ticket={ticket}
        title={title}
        entry={logging === "new" ? null : logging}
        onSave={(start, minutes, note) =>
          run(
            () => {
              const end = new Date(
                start.getTime() + minutes * 60_000,
              ).toISOString();
              return logging && logging !== "new"
                ? api.updateTimeEntry(logging.id, {
                    startTime: start.toISOString(),
                    endTime: end,
                    description: note,
                  })
                : api.createTimeEntry({
                    taskId,
                    startTime: start.toISOString(),
                    endTime: end,
                    description: note || undefined,
                  });
            },
            {
              success:
                logging === "new"
                  ? t("mobile:taskDetail.time.logged")
                  : undefined,
            },
          )
        }
      />
    </View>
  );
}
