import type { Editor } from "@tiptap/core";
import { Fragment } from "@tiptap/pm/model";
import { Selection, TextSelection } from "@tiptap/pm/state";
import {
  COLLAPSIBLE_SECTION,
  isSectionOpen,
  setSectionOpen,
} from "./collapsible-state";

export const COLLAPSIBLE_TITLE = "collapsibleTitle";

/** The section whose title holds the cursor. */
function titleContext(editor: Editor) {
  const { selection } = editor.state;
  const { $from } = selection;
  if (!selection.empty || $from.parent.type.name !== COLLAPSIBLE_TITLE) {
    return null;
  }
  const depth = $from.depth - 1;
  return { $from, section: $from.node(depth), pos: $from.before(depth) };
}

/** Enter in a title continues inside an open section and after a closed one. */
export function leaveTitle(editor: Editor): boolean {
  const context = titleContext(editor);
  if (!context) return false;
  const { $from, section, pos } = context;
  const { state, view } = editor;
  const { paragraph } = state.schema.nodes;
  const tr = state.tr;
  let target: number;

  if (isSectionOpen(state, pos)) {
    const rest = $from.parent.content.cut($from.parentOffset);
    const first = section.child(1);
    const reuse = first.type === paragraph && !first.content.size;
    // Where the first block of content starts once the title has been cut.
    target = $from.after() - rest.size;
    tr.delete($from.pos, $from.end()).replaceWith(
      target,
      target + (reuse ? first.nodeSize : 0),
      paragraph.create(null, rest),
    );
  } else {
    target = pos + section.nodeSize;
    tr.insert(target, paragraph.create());
  }

  tr.setSelection(TextSelection.create(tr.doc, target + 1));
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** Backspace at the start of a title turns the section back into plain blocks. */
export function unwrapSection(editor: Editor): boolean {
  const context = titleContext(editor);
  if (!context || context.$from.parentOffset !== 0) return false;
  const { section, pos } = context;
  const { state, view } = editor;
  const { paragraph } = state.schema.nodes;
  const title = section.child(0);
  const content = section.content.cut(title.nodeSize);
  const emptyContent =
    content.childCount === 1 &&
    content.child(0).type === paragraph &&
    content.child(0).content.size === 0;

  let blocks = emptyContent ? Fragment.empty : content;
  if (title.content.size || !blocks.childCount) {
    blocks = blocks.addToStart(paragraph.create(null, title.content));
  }

  const tr = state.tr.replaceWith(pos, pos + section.nodeSize, blocks);
  tr.setSelection(Selection.near(tr.doc.resolve(pos), 1));
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** Forward delete at the end of a closed title must not pull hidden text into it. */
export function guardClosedTitle(editor: Editor): boolean {
  const context = titleContext(editor);
  if (!context) return false;
  const { $from, pos } = context;
  return (
    $from.parentOffset === $from.parent.content.size &&
    !isSectionOpen(editor.state, pos)
  );
}

/**
 * Enter on the last line of a section leaves it when that line is empty or is
 * the closing `+++` typed by hand.
 */
export function leaveContent(editor: Editor): boolean {
  const { state, view } = editor;
  const { selection } = state;
  const { $from } = selection;
  const depth = $from.depth - 1;
  if (
    !selection.empty ||
    depth < 1 ||
    $from.node(depth).type.name !== COLLAPSIBLE_SECTION ||
    $from.parent.type.name !== "paragraph" ||
    $from.index(depth) !== $from.node(depth).childCount - 1
  ) {
    return false;
  }

  const text = $from.parent.textContent.trim();
  if ($from.parent.content.size && text !== "+++") return false;

  const pos = $from.before(depth);
  const tr = state.tr;
  // The title and at least one block of content have to stay.
  if ($from.index(depth) > 1) {
    tr.delete($from.before(), $from.after());
  } else {
    tr.delete($from.start(), $from.end());
  }
  const after = pos + (tr.doc.nodeAt(pos)?.nodeSize ?? 0);
  tr.insert(after, state.schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, after + 1));
  view.dispatch(tr.scrollIntoView());
  return true;
}

/**
 * Inserts an open, empty section at the cursor. Sections do not nest and a
 * table cell cannot be saved with one, so from there it goes after the block.
 */
export function insertCollapsibleSection(editor: Editor): boolean {
  const { state, view } = editor;
  const { nodes } = state.schema;
  const { $from } = state.selection;
  const section = nodes[COLLAPSIBLE_SECTION].create(null, [
    nodes[COLLAPSIBLE_TITLE].create(),
    nodes.paragraph.create(),
  ]);

  let outer = 0;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === COLLAPSIBLE_SECTION || name === "table") outer = depth;
  }

  const tr = state.tr;
  let pos: number;
  if (outer) {
    pos = $from.after(outer);
    tr.insert(pos, section);
  } else {
    // Replacing an empty line avoids leaving one behind above the section.
    const emptyLine =
      $from.parent.type === nodes.paragraph &&
      $from.parent.content.size === 0 &&
      $from
        .node(-1)
        .canReplaceWith($from.index(-1), $from.indexAfter(-1), section.type);
    if (emptyLine) {
      pos = $from.before();
      tr.replaceWith(pos, $from.after(), section);
    } else {
      tr.replaceSelectionWith(section);
      pos = -1;
      tr.doc.descendants((node, at) => {
        if (node === section) pos = at;
        return pos === -1;
      });
      if (pos === -1) return false;
    }
  }

  setSectionOpen(tr, pos, true).setMeta("addToHistory", true);
  tr.setSelection(TextSelection.create(tr.doc, pos + 2));
  view.dispatch(tr.scrollIntoView());
  return true;
}
