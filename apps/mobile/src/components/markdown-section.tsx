import { ChevronDown, ChevronRight } from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { toPlainText } from "@/lib/markdown";
import { font, useColors } from "@/theme";

/** A `+++` section: only its title line until the reader opens it. */
export function MarkdownSection({
  title,
  size,
  quoted,
  children,
}: {
  title: string;
  size: number;
  quoted?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const [open, setOpen] = useState(false);
  const Arrow = open ? ChevronDown : ChevronRight;
  const heading = toPlainText(title) || t("mobile:editor.sectionTitle");

  return (
    <View
      style={[
        { marginVertical: 4 },
        quoted && {
          borderLeftWidth: 2,
          borderLeftColor: c.fillStrong,
          paddingLeft: 12,
        },
      ]}
    >
      <Pressable
        onPress={() => setOpen((current) => !current)}
        accessibilityRole="button"
        accessibilityLabel={heading}
        accessibilityHint={t("mobile:editor.sectionToggle")}
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}
      >
        <View style={{ paddingTop: Math.round(size * 0.3) }}>
          <Arrow size={size} color={c.muted} />
        </View>
        <Text
          style={{
            flex: 1,
            fontFamily: font.semibold,
            fontSize: size,
            lineHeight: Math.round(size * 1.6),
            color: c.ink,
          }}
        >
          {heading}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ paddingLeft: size + 6, paddingTop: 4 }}>{children}</View>
      ) : null}
    </View>
  );
}
