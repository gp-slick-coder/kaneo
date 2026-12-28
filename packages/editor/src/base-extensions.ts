import type { AnyExtension } from "@tiptap/core";
import Placeholder from "@tiptap/extension-placeholder";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { AttachmentCard } from "./attachment-card";
import { CollapsibleSection } from "./collapsible-section/collapsible-section";
import { EmbedBlock } from "./embed-block";
import { KaneoImage } from "./kaneo-image";
import { KaneoIssueLink } from "./kaneo-issue-link";
import { InlineCodeInputRule } from "./inline-code-input-rule";
import { SafeHardBreak } from "./safe-hard-break";
import { KaneoTable } from "./table-markdown";

export type BaseExtensionNodes = {
  attachmentCard?: AnyExtension;
  kaneoIssueLink?: AnyExtension;
  image?: AnyExtension;
  taskItem?: AnyExtension;
  embedBlock?: AnyExtension;
  collapsibleSection?: AnyExtension;
};

export type BaseExtensionsOptions = {
  placeholder: string;
  keymap?: AnyExtension[];
  decorations?: AnyExtension[];
  extra?: AnyExtension[];
  nodes?: BaseExtensionNodes;
  tableResizable?: boolean;
};

export function createBaseExtensions({
  placeholder,
  keymap = [],
  decorations = [],
  extra = [],
  nodes = {},
  tableResizable = true,
}: BaseExtensionsOptions): AnyExtension[] {
  const image = nodes.image ?? KaneoImage;
  const taskItem = nodes.taskItem ?? TaskItem;

  return [
    StarterKit.configure({
      codeBlock: { HTMLAttributes: { class: "kaneo-tiptap-codeblock" } },
      trailingNode: false,
      heading: { levels: [1, 2, 3] },
      hardBreak: false,
    }),
    SafeHardBreak,
    InlineCodeInputRule,
    ...keymap,
    Markdown.configure({ markedOptions: { breaks: true, gfm: true } }),
    ...decorations,
    nodes.embedBlock ?? EmbedBlock,
    nodes.attachmentCard ?? AttachmentCard,
    nodes.kaneoIssueLink ?? KaneoIssueLink,
    nodes.collapsibleSection ?? CollapsibleSection,
    ...extra,
    TaskList,
    image.configure({
      HTMLAttributes: { class: "kaneo-editor-image", loading: "lazy" },
    }),
    taskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder }),
    KaneoTable.configure({ resizable: tableResizable }),
    TableRow,
    TableHeader,
    TableCell,
  ];
}
