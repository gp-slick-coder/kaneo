import {
  Fragment,
  type Node as ProseMirrorNode,
  type NodeType,
} from "@tiptap/pm/model";

/**
 * The plain blocks a section stands for: its title as a paragraph, then its
 * content. An empty title or empty content is left out, but not both.
 */
export function unwrappedBlocks(
  section: ProseMirrorNode,
  paragraph: NodeType,
): Fragment {
  const title = section.child(0);
  const content = section.content.cut(title.nodeSize);
  const emptyContent =
    content.childCount === 1 &&
    content.child(0).type === paragraph &&
    content.child(0).content.size === 0;

  const blocks = emptyContent ? Fragment.empty : content;
  return title.content.size || !blocks.childCount
    ? blocks.addToStart(paragraph.create(null, title.content))
    : blocks;
}
