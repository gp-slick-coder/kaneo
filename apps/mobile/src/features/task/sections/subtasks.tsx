import { CornerLeftUp, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Avatar } from "@/components/avatar";
import { ConfirmDialog } from "@/components/sheet";
import { Txt } from "@/components/text";
import { Checkbox, IconButton, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { TaskRelation } from "@/lib/api/types";
import { useAction } from "@/lib/query";
import { useColors } from "@/theme";

import { parentRelation } from "../relation-link";
import { toggleSubtaskCompletion } from "../toggle-subtask-completion";
import { SectionTitle } from "./section-title";

export function Subtasks({
  taskId,
  relations,
  onOpen,
  onAdd,
}: {
  taskId: string;
  relations: TaskRelation[];
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const { run } = useAction();
  const subtasks = relations
    .filter(
      (r) =>
        r.relationType === "subtask" &&
        r.sourceTaskId === taskId &&
        r.targetTask,
    )
    .map((r) => r.targetTask!);
  const parentLink = parentRelation(taskId, relations);
  const parent = parentLink?.sourceTask;
  const [removingParent, setRemovingParent] = useState(false);
  const done = subtasks.filter((s) => s.isCompleted).length;

  return (
    <View>
      <SectionTitle
        title={t("mobile:taskDetail.subtasks.title")}
        count={subtasks.length ? `${done}/${subtasks.length}` : undefined}
        onAdd={onAdd}
        addLabel={t("mobile:taskDetail.subtasks.add")}
      />
      {parent ? (
        <Touch
          onPress={() => onOpen(parent.id)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 40,
          }}
        >
          <CornerLeftUp size={16} color={c.muted} strokeWidth={2} />
          <View style={{ flex: 1 }}>
            <Txt variant="micro" tone="faint">
              {t("mobile:taskDetail.subtasks.parent")}
            </Txt>
            <Txt variant="bodySm" numberOfLines={1}>
              {parent.title}
            </Txt>
          </View>
          <IconButton
            label={t("mobile:taskDetail.relations.remove")}
            size={28}
            onPress={() => setRemovingParent(true)}
          >
            <X size={14} color={c.faint} />
          </IconButton>
        </Touch>
      ) : null}
      {subtasks.map((s) => (
        <Touch
          key={s.id}
          onPress={() => onOpen(s.id)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 36,
            paddingVertical: 6,
          }}
        >
          <Checkbox
            checked={!!s.isCompleted}
            disabled={s.status === "archived"}
            onPress={
              s.status === "archived"
                ? undefined
                : () => run(() => toggleSubtaskCompletion(s))
            }
          />
          <Txt
            variant="bodySm"
            tone={s.isCompleted ? "faint" : "ink"}
            strike={!!s.isCompleted}
            style={{ flex: 1 }}
            numberOfLines={2}
          >
            {s.title}
          </Txt>
          {s.status === "archived" ? (
            <Txt variant="micro" tone="faint">
              {t("mobile:taskDetail.status.archived")}
            </Txt>
          ) : null}
          {s.assigneeName ? <Avatar name={s.assigneeName} size={20} /> : null}
        </Touch>
      ))}
      {!subtasks.length && !parent ? (
        <Txt variant="meta" tone="faint">
          {t("mobile:taskDetail.subtasks.empty")}
        </Txt>
      ) : null}
      <ConfirmDialog
        visible={removingParent}
        title={t("mobile:taskDetail.relations.removeTitle")}
        message={t("mobile:taskDetail.relations.removeMessage")}
        confirmLabel={t("mobile:taskDetail.relations.removeConfirm")}
        onClose={() => setRemovingParent(false)}
        onConfirm={() =>
          parentLink && run(() => api.deleteRelation(parentLink.id))
        }
      />
    </View>
  );
}
