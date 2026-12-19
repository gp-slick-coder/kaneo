import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { DatePickerSheet, TextInputSheet } from "@/components/pickers";
import { MultiSelectSheet, OptionSheet } from "@/components/sheet";
import { Txt } from "@/components/text";
import { Switch, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { CustomFieldDefinition } from "@/lib/api/types";
import { formatDate, toIsoDay, type Day } from "@/lib/format";
import { useAction } from "@/lib/query";

import type { TaskExtras } from "../use-task";
import { SectionTitle } from "./section-title";
import { stringList } from "./string-list";

// Like the web card row: values as plain text; multi-select shows the first few, then a muted "+N".
export const VISIBLE_OPTIONS = 2;

export function CustomFields({
  taskId,
  extras,
}: {
  taskId: string;
  extras: TaskExtras;
}) {
  const { t } = useTranslation(["mobile"]);
  const { run } = useAction();
  const [editing, setEditing] = useState<CustomFieldDefinition | null>(null);
  if (!extras.fields.length) return null;
  const valueOf = (id: string) =>
    extras.fieldValues.find((v) => v.fieldId === id)?.value ?? null;
  const set = (fieldId: string, value: string) =>
    run(() => api.setCustomFieldValue(taskId, fieldId, value));

  return (
    <View>
      <SectionTitle title={t("mobile:taskDetail.fields.title")} />
      {extras.fields.map((f) => {
        const value = valueOf(f.id);
        let display: ReactNode = null;
        if (f.type === "boolean") {
          display = (
            <Switch
              value={value === "true"}
              onChange={(v) => set(f.id, String(v))}
            />
          );
        } else if (f.type === "multiselect") {
          const items = stringList(value);
          const more = items.length - VISIBLE_OPTIONS;
          display = items.length ? (
            <Txt variant="bodySm" numberOfLines={2}>
              {items.slice(0, VISIBLE_OPTIONS).join(", ")}
              {more > 0 ? (
                <Txt variant="bodySm" tone="muted">{` +${more}`}</Txt>
              ) : null}
            </Txt>
          ) : null;
        } else if (value) {
          display = (
            <Txt
              variant={f.type === "number" ? "monoMd" : "bodySm"}
              numberOfLines={3}
            >
              {f.type === "date" ? formatDate(value) : value}
            </Txt>
          );
        }
        return (
          <Touch
            key={f.id}
            disabled={f.type === "boolean"}
            onPress={() => setEditing(f)}
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 12,
              minHeight: 40,
              paddingVertical: 8,
            }}
          >
            <Txt
              variant="bodySm"
              tone="muted"
              style={{ width: 112, paddingTop: 2 }}
              numberOfLines={2}
            >
              {f.name}
              {f.required ? " *" : ""}
            </Txt>
            <View style={{ flex: 1, minHeight: 24, justifyContent: "center" }}>
              {display ?? (
                <Txt variant="bodySm" tone="placeholder">
                  {t("mobile:taskDetail.fields.empty")}
                </Txt>
              )}
            </View>
          </Touch>
        );
      })}

      <DatePickerSheet
        visible={editing?.type === "date"}
        onClose={() => setEditing(null)}
        title={editing?.name ?? ""}
        value={editing ? valueOf(editing.id) : null}
        onPick={(day: Day | null) =>
          editing && set(editing.id, day ? toIsoDay(day) : "")
        }
      />
      <OptionSheet
        visible={editing?.type === "dropdown"}
        onClose={() => setEditing(null)}
        title={editing?.name ?? ""}
        selected={editing ? (valueOf(editing.id) ?? "") : ""}
        options={[
          { value: "", label: t("mobile:taskDetail.fields.none") },
          ...stringList(editing?.options).map((o) => ({ value: o, label: o })),
        ]}
        onSelect={(v) => editing && set(editing.id, v)}
      />
      <MultiSelectSheet
        visible={editing?.type === "multiselect"}
        onClose={() => setEditing(null)}
        title={editing?.name ?? ""}
        options={stringList(editing?.options)}
        selected={editing ? stringList(valueOf(editing.id)) : []}
        onSave={(values) => editing && set(editing.id, JSON.stringify(values))}
      />
      <TextInputSheet
        visible={!!editing && ["text", "number"].includes(editing.type)}
        onClose={() => setEditing(null)}
        title={editing?.name ?? ""}
        initial={editing ? (valueOf(editing.id) ?? "") : ""}
        multiline={editing?.type === "text"}
        keyboardType={editing?.type === "number" ? "decimal-pad" : "default"}
        validate={(v) => !editing?.required || v.trim().length > 0}
        onSubmit={(v) => editing && set(editing.id, v)}
      />
    </View>
  );
}
