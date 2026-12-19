import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Link2, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Sheet } from "@/components/sheet";
import { Txt } from "@/components/text";
import { useToast } from "@/components/toast";
import { IconButton, Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import { useAction } from "@/lib/query";
import { useColors } from "@/theme";

import { isWebUrl } from "../link-url";
import type { TaskExtras } from "../use-task";
import { AddLinkForm } from "./add-link-form";
import { GitGlyph } from "./git-glyph";
import { SectionTitle } from "./section-title";

export function Links({
  taskId,
  extras,
}: {
  taskId: string;
  extras: TaskExtras;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const toast = useToast();
  const { run } = useAction();
  const [adding, setAdding] = useState(false);

  return (
    <View>
      <SectionTitle
        title={t("mobile:taskDetail.links.title")}
        onAdd={() => setAdding(true)}
        addLabel={t("mobile:taskDetail.links.add")}
      />
      <View style={{ gap: 6 }}>
        {extras.links.map((l) => {
          const synced = !!l.integrationId;
          return (
            <Touch
              key={l.id}
              onPress={() =>
                (isWebUrl(l.url)
                  ? WebBrowser.openBrowserAsync(l.url)
                  : Linking.openURL(l.url)
                ).catch(() =>
                  toast.show(t("mobile:taskDetail.links.openFailed"), "error"),
                )
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 48,
                paddingLeft: 12,
                paddingRight: synced ? 12 : 4,
                paddingVertical: 8,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: c.hairline,
              }}
            >
              {synced ? (
                <GitGlyph color={c.successFg} />
              ) : (
                <Link2 size={16} color={c.muted} strokeWidth={2} />
              )}
              <View style={{ flex: 1 }}>
                <Txt variant="bodySm" weight="medium" numberOfLines={1}>
                  {l.title ?? l.url}
                </Txt>
                <Txt variant="mono" tone="muted" numberOfLines={1}>
                  {synced
                    ? l.resourceType.replace(/_/g, " ")
                    : l.url.replace(/^https?:\/\//, "")}
                </Txt>
              </View>
              {synced ? (
                <Txt variant="micro" tone="faint">
                  {t("mobile:taskDetail.links.synced")}
                </Txt>
              ) : (
                <IconButton
                  label={t("mobile:taskDetail.links.remove")}
                  size={32}
                  onPress={() =>
                    run(() => api.deleteExternalLink(taskId, l.id))
                  }
                >
                  <X size={14} color={c.faint} />
                </IconButton>
              )}
            </Touch>
          );
        })}
        {!extras.links.length ? (
          <Txt variant="meta" tone="faint">
            {t("mobile:taskDetail.links.empty")}
          </Txt>
        ) : null}
      </View>
      <Sheet
        visible={adding}
        onClose={() => setAdding(false)}
        title={t("mobile:taskDetail.links.add")}
      >
        <AddLinkForm
          onCancel={() => setAdding(false)}
          onAdd={(url, title) => {
            void run(() => api.createExternalLink(taskId, url, title));
            setAdding(false);
          }}
        />
      </Sheet>
    </View>
  );
}
