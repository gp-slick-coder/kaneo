import { X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { StatusIcon } from "@/components/icons";
import { ConfirmDialog } from "@/components/sheet";
import { Txt } from "@/components/text";
import { IconButton, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { TaskRelation } from "@/lib/api/types";
import { useAction } from "@/lib/query";
import { useColors } from "@/theme";

import { AddRelationSheet } from "./add-relation-sheet";
import { SectionTitle } from "./section-title";

export function Relations({
  taskId,
  projectId,
  relations,
  workspaceId,
  onOpen,
}: {
  taskId: string;
  projectId: string;
  relations: TaskRelation[];
  workspaceId?: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TaskRelation | null>(null);
  const others = relations.filter((r) => r.relationType !== "subtask");

  return (
    <View>
      <SectionTitle
        title={t("mobile:taskDetail.relations.title")}
        onAdd={() => setAdding(true)}
        addLabel={t("mobile:taskDetail.relations.link")}
      />
      {others.map((r) => {
        const outgoing = r.sourceTaskId === taskId;
        const other = outgoing ? r.targetTask : r.sourceTask;
        if (!other) return null;
        const isRelated = r.relationType !== "blocks";
        const kind = isRelated
          ? t("mobile:taskDetail.relations.related")
          : outgoing
            ? t("mobile:taskDetail.relations.blocks")
            : t("mobile:taskDetail.relations.blockedBy");
        return (
          <Touch
            key={r.id}
            onPress={() => onOpen(other.id)}
            onLongPress={() => setRemoving(r)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 40,
            }}
          >
            <Txt
              variant="caption"
              weight="medium"
              tone={isRelated ? "muted" : "danger"}
              style={{ width: 72 }}
            >
              {kind}
            </Txt>
            <StatusIcon
              status={other.isCompleted ? "done" : "to-do"}
              size={14}
            />
            <Txt
              variant="bodySm"
              tone={other.isCompleted ? "faint" : "ink"}
              strike={!!other.isCompleted}
              numberOfLines={1}
              style={{ flex: 1 }}
            >
              {other.title}
            </Txt>
            <IconButton
              label={t("mobile:taskDetail.relations.remove")}
              size={28}
              onPress={() => setRemoving(r)}
            >
              <X size={14} color={c.faint} />
            </IconButton>
          </Touch>
        );
      })}
      {!others.length ? (
        <Txt variant="meta" tone="faint">
          {t("mobile:taskDetail.relations.empty")}
        </Txt>
      ) : null}
      <AddRelationSheet
        visible={adding}
        onClose={() => setAdding(false)}
        taskId={taskId}
        projectId={projectId}
        relations={relations}
        workspaceId={workspaceId}
      />
      <ConfirmDialog
        visible={!!removing}
        title={t("mobile:taskDetail.relations.removeTitle")}
        message={t("mobile:taskDetail.relations.removeMessage")}
        confirmLabel={t("mobile:taskDetail.relations.removeConfirm")}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && run(() => api.deleteRelation(removing.id))}
      />
    </View>
  );
}
