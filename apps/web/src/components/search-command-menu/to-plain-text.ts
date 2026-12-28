import { withoutSectionContent } from "@kaneo/editor/collapsible-markdown";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

function decodeEntities(text: string) {
  return text.replace(
    /&(amp|lt|gt|quot|#39|nbsp);/g,
    (_, name: string) => ENTITIES[name],
  );
}

/** The editor writes mentions, files and links as tags; this is their text. */
function tagText(tag: string, rawAttributes: string) {
  const attributes: Record<string, string> = {};
  for (const [, name, value] of rawAttributes.matchAll(/([\w-]+)="([^"]*)"/g))
    attributes[name] = value;
  switch (tag) {
    case "kaneo-mention":
      return attributes.label ? `@${attributes.label}` : "";
    case "kaneo-attachment":
      return ` ${attributes.filename ?? ""} `;
    case "kaneo-issue-link":
      return ` ${attributes["issue-key"] || attributes.url || ""} `;
    default:
      return ` ${attributes.url ?? ""} `;
  }
}

/** A description as one line of readable text, for the search preview. */
export function toPlainText(markdown: string): string {
  // Code and escaped characters are literal text, so they are set aside before
  // the formatting is removed. The markers are private-use characters.
  const literals: string[] = [];
  const keep = (text: string) => `\ue000${literals.push(text) - 1}\ue001`;

  const text = withoutSectionContent(markdown)
    .replace(
      /^[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^[ \t]*\1[`~]*[ \t]*$/gm,
      (_, _fence, code: string) => keep(code),
    )
    .replace(
      /\\([!-/:-@[-`{-~])|(`+)([^\n]*?[^`\n])\2(?!`)/g,
      (_, escaped: string | undefined, _ticks, code: string) =>
        keep(escaped ?? code),
    )
    .replace(
      /<kaneo-mention\b([^>]*)>[\s\S]*?<\/kaneo-mention>/g,
      (_, attributes: string) => tagText("kaneo-mention", attributes),
    )
    .replace(
      /<(kaneo-(?:attachment|issue-link|embed))\b([^>]*)>/g,
      (_, tag: string, attributes: string) => tagText(tag, attributes),
    )
    .replace(/<((?:https?:\/\/|mailto:)[^\s>]+)>/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    // Older descriptions are HTML: blocks separate words, inline tags do not.
    .replace(/<\/?(?:p|div|br|li|ul|ol|h[1-6]|tr|td|th|pre)\b[^>]*>/gi, " ")
    .replace(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>/gi, "")
    // Rules and table dividers, then the markers that open a line.
    .replace(/^[ \t]*(?:([-*_=])[ \t]*)(?:\1[ \t]*){2,}$/gm, "")
    .replace(/^[ \t]*\|?(?:[ \t]*:?-+:?[ \t]*\|)+[ \t:-]*$/gm, "")
    .replace(/^[ \t]*(?:>[ \t]*)+/gm, "")
    .replace(/^[ \t]*(?:#{1,6}|[-*+])(?:[ \t]+|$)/gm, "")
    .replace(/^[ \t]*(\d+\.[ \t]+)?\[[ xX]\][ \t]+/gm, "$1")
    .replace(/^[ \t]*\|.*$/gm, (row) => row.replaceAll("|", " "))
    // Emphasis. Underscores inside a word, as in snake_case, stay.
    .replace(/(\*\*|~~)(?=\S)([^\n]*?\S)\1/g, "$2")
    .replace(/\*(?=\S)([^\n]*?\S)\*/g, "$1")
    .replace(
      /(?<![\p{L}\p{N}])(__|_)(?=\S)([^\n]*?\S)\1(?![\p{L}\p{N}])/gu,
      "$2",
    );

  return decodeEntities(text.replace(/\\$/gm, ""))
    .replace(/\ue000(\d+)\ue001/g, (_, index) => literals[Number(index)] ?? "")
    .replace(/\s+/g, " ")
    .trim();
}
