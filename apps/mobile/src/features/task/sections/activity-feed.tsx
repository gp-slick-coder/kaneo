import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Avatar } from "@/components/avatar";
import { MarkdownText } from "@/components/markdown";
import { TextInputSheet } from "@/components/pickers";
import { ConfirmDialog, OptionSheet } from "@/components/sheet";
import { Txt } from "@/components/text";
import { Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { Activity, WorkspaceMember } from "@/lib/api/types";
import { describeActivity } from "@/lib/describe";
import { relativeLong } from "@/lib/format";
import { useAction } from "@/lib/query";
import { useColors } from "@/theme";

import { foldActivities } from "../fold-activities";

export function ActivityFeed({
  activities,
  members,
  currentUserId,
  currentUserName,
  statusNames,
}: {
  activities: Activity[];
  members: WorkspaceMember[];
  currentUserId: string;
  currentUserName: string;
  statusNames: Record<string, string>;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const { run } = useAction();
  const [menuFor, setMenuFor] = useState<Activity | null>(null);
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [expanded, setExpanded] = useState(false);
  const { visible, hiddenCount } = foldActivities(activities, {
    expanded,
    isComment: (a) => a.type === "comment",
  });

  return (
    <View
      style={{
        gap: 14,
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: c.divider,
      }}
    >
      <Txt variant="bodySm" weight="semibold">
        {t("mobile:taskDetail.activity.title")}
      </Txt>
      {hiddenCount > 0 && (
        <Touch
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          hitSlop={8}
          style={{ alignSelf: "flex-start" }}
        >
          <Txt variant="meta" tone="muted" weight="semibold">
            {expanded
              ? t("mobile:taskDetail.activity.showLess")
              : t("mobile:taskDetail.activity.showMore", {
                  count: hiddenCount,
                })}
          </Txt>
        </Touch>
      )}
      {visible.map(({ item: a }) => {
        const member = members.find((m) => m.id === a.userId);
        const name =
          member?.name ??
          a.externalUserName ??
          (a.userId ? t("mobile:taskDetail.someone") : "Kaneo");
        if (a.type !== "comment") {
          return (
            <View
              key={a.id}
              style={{
                flexDirection: "row",
                gap: 12,
                alignItems: "flex-start",
              }}
            >
              <View style={{ width: 24, alignItems: "center", paddingTop: 6 }}>
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: c.placeholder,
                  }}
                />
              </View>
              <Txt
                variant="meta"
                tone="muted"
                style={{ flex: 1, lineHeight: 18 }}
              >
                {t("mobile:taskDetail.activity.entry", {
                  name,
                  action: describeActivity(
                    a.type,
                    a.eventData,
                    a.content,
                    statusNames,
                  ),
                })}
              </Txt>
              <Txt variant="caption" tone="faint">
                {relativeLong(a.createdAt, { ago: false })}
              </Txt>
            </View>
          );
        }
        const mine = a.userId === currentUserId;
        const mentionsMe =
          (a.content ?? "").includes(`id="${currentUserId}"`) ||
          (a.content ?? "").includes(`@${currentUserName}`);
        const edited = a.updatedAt && a.updatedAt !== a.createdAt;
        return (
          <View key={a.id} style={{ flexDirection: "row", gap: 12 }}>
            <Avatar name={name} image={member?.image} size={24} />
            <Touch
              disabled={!mine}
              onLongPress={() => setMenuFor(a)}
              style={{
                flex: 1,
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 10,
                backgroundColor: mentionsMe ? c.mentionBg : c.input,
                borderWidth: mentionsMe ? 1 : 0,
                borderColor: c.mentionBorder,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <Txt variant="meta" weight="semibold">
                  {name}
                </Txt>
                <Txt variant="caption" tone="faint">
                  {edited
                    ? t("mobile:taskDetail.activity.edited", {
                        time: relativeLong(a.createdAt),
                      })
                    : relativeLong(a.createdAt)}
                </Txt>
              </View>
              <MarkdownText size={14}>{a.content ?? ""}</MarkdownText>
            </Touch>
          </View>
        );
      })}
      <OptionSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={t("mobile:taskDetail.activity.comment")}
        options={[
          { value: "edit", label: t("mobile:taskDetail.activity.edit") },
          {
            value: "delete",
            label: t("mobile:common.delete"),
            tone: "danger" as const,
          },
        ]}
        onSelect={(v) =>
          v === "edit" ? setEditing(menuFor) : setDeleting(menuFor)
        }
      />
      <TextInputSheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={t("mobile:taskDetail.activity.editComment")}
        initial={editing?.content ?? ""}
        multiline
        onSubmit={(text) =>
          editing && run(() => api.updateComment(editing.id, text))
        }
      />
      <ConfirmDialog
        visible={!!deleting}
        title={t("mobile:taskDetail.activity.deleteTitle")}
        message={t("mobile:taskDetail.activity.deleteMessage")}
        confirmLabel={t("mobile:common.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && run(() => api.deleteComment(deleting.id))}
      />
    </View>
  );
}
