import { CollapsibleSection as CollapsibleSectionNode } from "@kaneo/editor";
import { i18n } from "@/lib/i18n";

export const CollapsibleSection = CollapsibleSectionNode.configure({
  toggleLabel: () => i18n.t("tasks:detail.editor.collapsible.toggle"),
  titlePlaceholder: () =>
    i18n.t("tasks:detail.editor.collapsible.titlePlaceholder"),
});
