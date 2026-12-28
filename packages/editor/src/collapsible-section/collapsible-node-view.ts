import type { NodeViewRenderer } from "@tiptap/core";
import { isSectionOpen, setSectionOpen } from "./collapsible-state";

/** An arrow button beside the section's title and content. */
export function collapsibleNodeView(
  toggleLabel: () => string,
): NodeViewRenderer {
  return ({ node, getPos, editor }) => {
    const dom = document.createElement("div");
    const toggle = document.createElement("button");
    const content = document.createElement("div");
    dom.className = "kaneo-collapsible";
    dom.dataset.type = "collapsible-section";
    toggle.type = "button";
    toggle.className = "kaneo-collapsible-toggle";
    toggle.contentEditable = "false";
    content.className = "kaneo-collapsible-body";
    dom.append(toggle, content);

    const position = () => getPos() ?? -1;
    const sync = () => {
      const pos = position();
      const open = pos >= 0 && isSectionOpen(editor.state, pos);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", toggleLabel());
    };

    // Keeps focus and the on-screen keyboard as they are.
    toggle.addEventListener("mousedown", (event) => event.preventDefault());
    toggle.addEventListener("click", () => {
      const pos = position();
      if (pos < 0) return;
      editor.view.dispatch(setSectionOpen(editor.state.tr, pos));
    });
    sync();

    return {
      dom,
      contentDOM: content,
      stopEvent: (event) => toggle.contains(event.target as globalThis.Node),
      ignoreMutation: (mutation) =>
        mutation.type !== "selection" &&
        (mutation.target === dom || toggle.contains(mutation.target)),
      update(updated) {
        if (updated.type !== node.type) return false;
        // ProseMirror has not finished redrawing, so read the state afterwards.
        queueMicrotask(sync);
        return true;
      },
    };
  };
}
