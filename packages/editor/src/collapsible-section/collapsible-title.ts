import { mergeAttributes, Node } from "@tiptap/core";
import { COLLAPSIBLE_TITLE } from "./collapsible-commands";

export type CollapsibleTitleOptions = { titlePlaceholder: () => string };

export const CollapsibleTitle = Node.create<CollapsibleTitleOptions>({
  name: COLLAPSIBLE_TITLE,
  content: "inline*",
  defining: true,
  selectable: false,

  addOptions() {
    return { titlePlaceholder: () => "Section title" };
  },

  parseHTML() {
    return [{ tag: "div[data-type='collapsible-title']" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        class: "kaneo-collapsible-title",
        "data-type": "collapsible-title",
        "data-placeholder": this.options.titlePlaceholder(),
      }),
      0,
    ];
  },
});
