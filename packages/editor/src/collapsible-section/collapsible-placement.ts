import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, TextSelection, type Transaction } from "@tiptap/pm/state";
import { COLLAPSIBLE_SECTION } from "./collapsible-state";
import { unwrappedBlocks } from "./unwrapped-blocks";

/*
 * `+++` cannot say everything the schema allows: an inner closing line would
 * close the outer section, and a table cell is saved on a single line. Such a
 * section turns into plain blocks, however it got there.
 */
function cannotBeSaved(doc: ProseMirrorNode, pos: number): boolean {
  const $pos = doc.resolve(pos);
  // Quoted lines start with `>`, so they cannot close a section around them.
  let quoted = false;
  for (let depth = $pos.depth; depth > 0; depth -= 1) {
    const name = $pos.node(depth).type.name;
    if (name === "tableCell" || name === "tableHeader") return true;
    if (name === "blockquote") quoted = true;
    if (name === COLLAPSIBLE_SECTION && !quoted) return true;
  }
  return false;
}

function unwrapAt(tr: Transaction, pos: number) {
  const section = tr.doc.nodeAt(pos);
  if (!section) return;
  const { selection } = tr;
  const inside =
    selection instanceof TextSelection &&
    selection.head > pos &&
    selection.head < pos + section.nodeSize;
  const blocks = unwrappedBlocks(section, tr.doc.type.schema.nodes.paragraph);
  tr.replaceWith(pos, pos + section.nodeSize, blocks);
  if (!inside) return;

  // The text moves up by the section's opening, and by the title if dropped.
  const title = section.child(0);
  const shift = title.content.size ? 1 : 1 + title.nodeSize;
  const head = Math.max(pos, selection.head - shift);
  tr.setSelection(TextSelection.near(tr.doc.resolve(head)));
}

export function collapsiblePlacementPlugin() {
  return new Plugin({
    appendTransaction(transactions, _oldState, state) {
      const changes = transactions.filter((tr) => tr.docChanged);
      if (!changes.length) return null;

      const misplaced: number[] = [];
      state.doc.descendants((node, pos) => {
        if (
          node.type.name === COLLAPSIBLE_SECTION &&
          cannotBeSaved(state.doc, pos)
        ) {
          misplaced.push(pos);
        }
      });
      if (!misplaced.length) return null;

      const tr = state.tr;
      // Last first, so the positions still to come stay where they are.
      for (const pos of misplaced.reverse()) unwrapAt(tr, pos);
      // Loading a text must not count as an edit.
      if (changes.every((change) => change.getMeta("preventUpdate"))) {
        tr.setMeta("preventUpdate", true);
      }
      return tr;
    },
  });
}
