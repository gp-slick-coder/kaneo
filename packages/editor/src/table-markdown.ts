import { renderTableToMarkdown, Table } from "@tiptap/extension-table";

const LISTS = new Set(["bulletList", "orderedList", "taskList"]);

/**
 * In a cell with several blocks, the upstream renderer writes each block's
 * children without the block itself, so list items ran together ("- one- two").
 * Lists are rendered whole; their line breaks then become `<br>` like any other.
 */
export const KaneoTable = Table.extend({
  renderMarkdown: (node, h) =>
    renderTableToMarkdown(node, {
      ...h,
      renderChildren: (nodes, separator) =>
        h.renderChildren(
          !Array.isArray(nodes) && LISTS.has(nodes.type ?? "")
            ? [nodes]
            : nodes,
          separator,
        ),
    }),
});
