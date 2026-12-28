import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model";
import { GapCursor } from "@tiptap/pm/gapcursor";
import {
  type EditorState,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/*
 * Which sections are open is view state: it lives in decorations, never in the
 * document, so toggling neither saves nor needs write access.
 */
export const COLLAPSIBLE_SECTION = "collapsibleSection";

type Change = { pos: number; open?: boolean };

const key = new PluginKey<DecorationSet>("collapsibleSections");

function openDecorationAt(decorations: DecorationSet, pos: number) {
  return decorations.find(pos, pos + 1).find((item) => item.from === pos);
}

export function isSectionOpen(state: EditorState, pos: number): boolean {
  const decorations = key.getState(state);
  return !!decorations && !!openDecorationAt(decorations, pos);
}

/** Opens or closes the section at `pos`; without `open` it flips. */
export function setSectionOpen(tr: Transaction, pos: number, open?: boolean) {
  const change: Change = { pos, open };
  return tr.setMeta(key, change).setMeta("addToHistory", false);
}

function applyChange(
  decorations: DecorationSet,
  doc: ProseMirrorNode,
  { pos, open }: Change,
) {
  const node = doc.nodeAt(pos);
  if (node?.type.name !== COLLAPSIBLE_SECTION) return decorations;
  const current = openDecorationAt(decorations, pos);
  if (open ?? !current) {
    return current
      ? decorations
      : decorations.add(doc, [
          Decoration.node(pos, pos + node.nodeSize, { class: "is-open" }),
        ]);
  }
  return current ? decorations.remove([current]) : decorations;
}

/** The position of the outermost closed section that hides `$pos`, if any. */
function hidingSection(state: EditorState, $pos: ResolvedPos): number | null {
  for (let depth = 1; depth <= $pos.depth; depth += 1) {
    if ($pos.node(depth).type.name !== COLLAPSIBLE_SECTION) continue;
    // The title, the first child, stays visible.
    if ($pos.index(depth) === 0) continue;
    const pos = $pos.before(depth);
    if (!isSectionOpen(state, pos)) return pos;
  }
  return null;
}

function titleEnd(doc: ProseMirrorNode, sectionPos: number) {
  const title = doc.nodeAt(sectionPos)?.firstChild;
  return sectionPos + 1 + (title?.nodeSize ?? 2) - 1;
}

/** Keeps the cursor out of content nobody can see. */
function visibleSelection(
  before: number,
  state: EditorState,
  changed: boolean,
): Selection | null {
  const { doc, selection } = state;
  if (!(selection instanceof TextSelection || selection instanceof GapCursor))
    return null;

  const { $head, $anchor } = selection;
  const hidden = hidingSection(state, $head);
  if (hidden === null) return null;

  const forward = $head.pos > before;
  const after = hidden + (doc.nodeAt(hidden)?.nodeSize ?? 0);
  const next = forward ? Selection.findFrom(doc.resolve(after), 1, true) : null;

  if (!selection.empty) {
    if (forward && !next) return null;
    return TextSelection.between(
      $anchor,
      next?.$head ?? doc.resolve(titleEnd(doc, hidden)),
    );
  }
  if (next) return next;
  // Nothing to type into after a section that ends the document.
  if ((forward || changed) && after === doc.content.size) {
    return new GapCursor(doc.resolve(after));
  }
  return TextSelection.create(doc, titleEnd(doc, hidden));
}

export function collapsibleStatePlugin() {
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, decorations) {
        const mapped = decorations.map(tr.mapping, tr.doc);
        const change = tr.getMeta(key) as Change | undefined;
        return change ? applyChange(mapped, tr.doc, change) : mapped;
      },
    },
    props: {
      decorations: (state) => key.getState(state),
    },
    appendTransaction(transactions, oldState, newState) {
      const relevant = transactions.some(
        (tr) => tr.selectionSet || tr.docChanged || tr.getMeta(key),
      );
      if (!relevant) return null;
      const before = transactions.reduce(
        (pos, tr) => tr.mapping.map(pos),
        oldState.selection.head,
      );
      const changed = transactions.some((tr) => tr.docChanged);
      const selection = visibleSelection(before, newState, changed);
      return selection ? newState.tr.setSelection(selection) : null;
    },
  });
}
