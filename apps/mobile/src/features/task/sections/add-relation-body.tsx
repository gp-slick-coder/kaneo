import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { PriorityIcon } from "@/components/icons";
import { SearchField } from "@/components/sheet";
import { Txt } from "@/components/text";
import { Button, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { SearchResult } from "@/lib/api/types";
import { qk, useAction } from "@/lib/query";

import { linkCandidates, relationLink, type LinkKind } from "../relation-link";
import type { AddRelationProps } from "./add-relation-props";

export function AddRelationBody({
  onClose,
  taskId,
  projectId,
  relations,
  workspaceId,
}: AddRelationProps) {
  const { t } = useTranslation(["mobile"]);
  const { run } = useAction();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [type, setType] = useState<LinkKind>("related");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const search = useQuery({
    queryKey: qk.search(workspaceId ?? "", debounced, "tasks"),
    queryFn: () => api.search(debounced, workspaceId!, "tasks"),
    enabled: !!debounced && !!workspaceId,
  });
  const results: SearchResult[] = debounced
    ? linkCandidates(
        search.data?.results ?? [],
        type,
        taskId,
        projectId,
        relations,
      )
    : [];
  const labels: Record<LinkKind, string> = {
    related: t("mobile:taskDetail.relations.relatedTo"),
    blocks: t("mobile:taskDetail.relations.blocks"),
    parent: t("mobile:taskDetail.subtasks.parent"),
  };

  return (
    <>
      <View style={{ paddingHorizontal: 20, gap: 10, paddingBottom: 8 }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {(["related", "blocks", "parent"] as const).map((kind) => (
            <Button
              key={kind}
              label={labels[kind]}
              kind={type === kind ? "primary" : "secondary"}
              size="sm"
              grow
              onPress={() => setType(kind)}
            />
          ))}
        </View>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t("mobile:taskDetail.relations.searchPlaceholder")}
          autoFocus
        />
      </View>
      <View style={{ paddingHorizontal: 8, paddingBottom: 8 }}>
        {results.map((r) => (
          <Touch
            key={r.id}
            onPress={() => {
              const link = relationLink(type, taskId, r.id, relations);
              void run(async () => {
                await api.createRelation(
                  link.sourceTaskId,
                  link.targetTaskId,
                  link.relationType,
                );
                if (link.replaces) await api.deleteRelation(link.replaces);
              });
              onClose();
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 48,
              paddingHorizontal: 12,
            }}
          >
            <PriorityIcon priority={r.priority} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodySm" numberOfLines={1}>
                {r.title}
              </Txt>
              {r.projectName ? (
                <Txt variant="caption" tone="faint">
                  {r.projectName}
                </Txt>
              ) : null}
            </View>
          </Touch>
        ))}
      </View>
    </>
  );
}
