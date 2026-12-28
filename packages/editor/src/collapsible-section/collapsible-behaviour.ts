import { Extension, InputRule } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  COLLAPSIBLE_TITLE,
  guardClosedTitle,
  leaveContent,
  leaveTitle,
  unwrapSection,
} from "./collapsible-commands";
import { collapsiblePlacementPlugin } from "./collapsible-placement";
import {
  COLLAPSIBLE_SECTION,
  collapsibleStatePlugin,
  setSectionOpen,
} from "./collapsible-state";

// Its own extension so its keys run before the default ones without making a
// section the schema's preferred block.
export const CollapsibleBehaviour = Extension.create({
  name: "collapsibleBehaviour",
  priority: 200,

  addKeyboardShortcuts() {
    const enter = () => leaveTitle(this.editor) || leaveContent(this.editor);
    const forwardDelete = () => guardClosedTitle(this.editor);
    return {
      Enter: enter,
      "Shift-Enter": () => leaveTitle(this.editor),
      Backspace: () => unwrapSection(this.editor),
      "Mod-Backspace": () => unwrapSection(this.editor),
      Delete: forwardDelete,
      "Mod-Delete": forwardDelete,
      "Alt-Delete": forwardDelete,
    };
  },

  addInputRules() {
    return [
      // Typing `+++ ` on a line of its own starts a section, as `# ` does a heading.
      new InputRule({
        find: /^\+\+\+ $/,
        handler: ({ state, range }) => {
          const { nodes } = state.schema;
          const $from = state.doc.resolve(range.from);
          if (
            $from.parent.type !== nodes.paragraph ||
            $from.node(-1).type.name !== "doc"
          ) {
            return null;
          }
          const pos = $from.before();
          const title = $from.parent.content.cut(range.to - $from.start());
          const section = nodes[COLLAPSIBLE_SECTION].create(null, [
            nodes[COLLAPSIBLE_TITLE].create(null, title),
            nodes.paragraph.create(),
          ]);
          const tr = state.tr.replaceWith(pos, $from.after(), section);
          setSectionOpen(tr, pos, true).setMeta("addToHistory", true);
          tr.setSelection(TextSelection.create(tr.doc, pos + 2));
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    // Placement first, so the cursor guard only sees sections that stay.
    return [collapsiblePlacementPlugin(), collapsibleStatePlugin()];
  },
});
