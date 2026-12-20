import { Plus } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Txt } from "@/components/text";
import { IconButton } from "@/components/ui";
import { useColors } from "@/theme";

export function SectionTitle({
  title,
  count,
  onAdd,
  addLabel,
  trailing,
}: {
  title: string;
  count?: string;
  onAdd?: () => void;
  addLabel?: string;
  trailing?: ReactNode;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 28,
        paddingBottom: 4,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
        <Txt variant="bodySm" weight="semibold">
          {title}
        </Txt>
        {count ? (
          <Txt variant="mono" tone="faint">
            {count}
          </Txt>
        ) : null}
      </View>
      {trailing}
      {onAdd ? (
        <IconButton
          label={addLabel ?? t("mobile:taskDetail.section.addTo", { title })}
          onPress={onAdd}
          size={28}
        >
          <Plus size={16} color={c.muted} strokeWidth={2} />
        </IconButton>
      ) : null}
    </View>
  );
}
