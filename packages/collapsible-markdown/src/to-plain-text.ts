import { withoutSectionContent } from "./index.js";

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
    (entity, name: string) => ENTITIES[name] ?? entity,
  );
}

/** The editor writes mentions, files and links as tags; this is their text. */
function tagText(tag: string, rawAttributes: string, content = "") {
  const attributes: Record<string, string> = {};
  for (const [, name, value] of rawAttributes.matchAll(/([\w-]+)="([^"]*)"/g))
    attributes[name as string] = value as string;
  switch (tag) {
    case "kaneo-mention": {
      // Older imported tags store the label as text inside the tag.
      const label = attributes.label || content.trim().replace(/^@/, "");
      return label ? `@${label}` : "";
    }
    case "kaneo-attachment":
      return ` ${attributes.filename ?? ""} `;
    case "kaneo-issue-link":
      return ` ${attributes["issue-key"] || attributes.url || ""} `;
    default:
      return ` ${attributes.url ?? ""} `;
  }
}

// Previews are short and truncated, so a long body is not cleaned in full.
const PREVIEW_SOURCE_LENGTH = 2000;

// Comments and images are never shown. The first group is what shows them as
// text instead: an escaped character, a code block or a code span.
const HIDDEN_MARKUP =
  /(\\[^\n]|^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^[ \t]*\2[`~]*[ \t]*$|(?![\s\S]))|(?<!`)(`+)(?!`)[^\n]*?(?<!`)\3(?!`))|<!--[\s\S]*?-->|!\[[^\]\n]*\]\([^)\n]*\)|<img\b[^<>]*>/gm;

function previewSource(markdown: string) {
  // Sections and hidden markup are removed first, so that the limit never cuts
  // one open and they do not use it up.
  const source = withoutSectionContent(markdown).replace(
    HIDDEN_MARKUP,
    (_, shown: string | undefined) => shown ?? "",
  );
  if (source.length <= PREVIEW_SOURCE_LENGTH) return source;
  // A link address or tag cut open by the limit would show as raw text.
  return source
    .slice(0, PREVIEW_SOURCE_LENGTH)
    .replace(/(?:!?\[[^\]\n]*\]\([^)\n]*|<\/?[a-z][^<>]*)$/i, "");
}

/** A description or comment as one line of readable text, for previews. */
export function toPlainText(markdown: string): string {
  // Code and escaped characters are literal text, so they are set aside before
  // the formatting is removed. The markers are private-use characters.
  const literals: string[] = [];
  const keep = (text: string) => `\ue000${literals.push(text) - 1}\ue001`;

  const text = previewSource(markdown)
    // A fence without an end, as after the limit, runs to the end of the text.
    .replace(
      /^[ \t]*(`{3,}|~{3,})[^\n]*\n([\s\S]*?)(?:^[ \t]*\1[`~]*[ \t]*$|(?![\s\S]))/gm,
      (_, _fence, code: string) => keep(code),
    )
    // A span opens with a whole run of backticks. Trying shorter parts of a long
    // run would take seconds.
    .replace(
      /\\([!-/:-@[-`{-~])|(?<!`)(`+)(?!`)([^\n]*?[^`\n])\2(?!`)/g,
      (_, escaped: string | undefined, _ticks, code: string) =>
        keep(escaped ?? code),
    )
    .replace(
      /<kaneo-mention\b([^>]*)>([\s\S]*?)<\/kaneo-mention>/g,
      (_, attributes: string, content: string) =>
        tagText("kaneo-mention", attributes, content),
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
