import { Link2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Button, TextField } from "@/components/ui";
import { useColors } from "@/theme";

import { normalizeLinkUrl } from "../link-url";

export function AddLinkForm({
  onCancel,
  onAdd,
}: {
  onCancel: () => void;
  onAdd: (url: string, title: string | null) => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  return (
    <View style={{ paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
      <TextField
        label={t("mobile:taskDetail.links.url")}
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        mono
        autoFocus
        leading={<Link2 size={16} color={c.muted} strokeWidth={2} />}
      />
      <TextField
        label={t("mobile:taskDetail.links.titleLabel")}
        aside={t("mobile:taskDetail.links.optional")}
        value={title}
        onChangeText={setTitle}
      />
      <View style={{ flexDirection: "row", gap: 8, paddingTop: 4 }}>
        <Button
          label={t("mobile:common.cancel")}
          kind="secondary"
          grow
          onPress={onCancel}
        />
        <Button
          label={t("mobile:taskDetail.links.add")}
          grow
          disabled={!url.trim()}
          onPress={() => onAdd(normalizeLinkUrl(url), title.trim() || null)}
        />
      </View>
    </View>
  );
}
