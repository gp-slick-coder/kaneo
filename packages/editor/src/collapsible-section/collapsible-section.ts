import { type JSONContent, mergeAttributes, Node } from "@tiptap/core";
import { CollapsibleBehaviour } from "./collapsible-behaviour";
import { COLLAPSIBLE_TITLE } from "./collapsible-commands";
import {
  escapeSectionContent,
  findCollapsibleSection,
  matchCollapsibleSection,
} from "./collapsible-markdown";
import { collapsibleNodeView } from "./collapsible-node-view";
import { COLLAPSIBLE_SECTION } from "./collapsible-state";
import { CollapsibleTitle } from "./collapsible-title";

export type CollapsibleSectionOptions = {
  toggleLabel: () => string;
  titlePlaceholder: () => string;
};

export const CollapsibleSection = Node.create<CollapsibleSectionOptions>({
  name: COLLAPSIBLE_SECTION,
  group: "block",
  content: `${COLLAPSIBLE_TITLE} block+`,
  defining: true,
  isolating: true,

  addOptions() {
    return {
      toggleLabel: () => "Show or hide section",
      titlePlaceholder: () => "Section title",
    };
  },

  addExtensions() {
    return [
      CollapsibleTitle.configure({
        titlePlaceholder: this.options.titlePlaceholder,
      }),
      CollapsibleBehaviour,
    ];
  },

  parseHTML() {
    return [{ tag: "div[data-type='collapsible-section']" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "collapsible-section" }),
      0,
    ];
  },

  addNodeView() {
    return collapsibleNodeView(this.options.toggleLabel);
  },

  markdownTokenizer: {
    name: COLLAPSIBLE_SECTION,
    level: "block",
    // Marked asks with the first character cut off and uses the answer to end a
    // paragraph, so only a line further down can start a section.
    start(src: string) {
      const newline = src.indexOf("\n");
      if (newline === -1) return -1;
      const index = findCollapsibleSection(src.slice(newline + 1));
      return index === -1 ? -1 : newline + 1 + index;
    },
    tokenize(src, _tokens, lexer) {
      const match = matchCollapsibleSection(src);
      if (!match) return undefined;
      return {
        type: COLLAPSIBLE_SECTION,
        raw: match.raw,
        titleTokens: lexer.inlineTokens(match.title),
        tokens: match.content ? lexer.blockTokens(match.content) : [],
      };
    },
  },

  parseMarkdown(token, helpers) {
    // Inside a list item marked calls a paragraph "text".
    const content = helpers.parseChildren(
      (token.tokens ?? []).map((child) =>
        child.type === "text" ? { ...child, type: "paragraph" } : child,
      ),
    );
    return helpers.createNode(COLLAPSIBLE_SECTION, undefined, [
      helpers.createNode(
        COLLAPSIBLE_TITLE,
        undefined,
        helpers.parseInline(token.titleTokens ?? []),
      ),
      ...(content.length ? content : [helpers.createNode("paragraph")]),
    ]);
  },

  renderMarkdown(node: JSONContent, helpers) {
    const [title, ...blocks] = node.content ?? [];
    // The title is one line, so a line break in it becomes a space.
    const heading = helpers
      .renderChildren(title?.content ?? [])
      .replace(/(?: {2,}|\\)?\n\s*/g, " ")
      .trim();
    const content = escapeSectionContent(
      helpers.renderChildren(blocks, "\n\n"),
    ).replace(/^\n+|\n+$/g, "");
    return [heading ? `+++ ${heading}` : "+++", content, "+++"]
      .filter(Boolean)
      .join("\n\n");
  },
});
