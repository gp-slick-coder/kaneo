/**
 * The `+++` syntax of collapsible sections, shared by the editor, the mobile
 * renderer and previews. This package must stay free of dependencies.
 *
 *     +++ Title
 *
 *     Content
 *
 *     +++
 */
const OPENING = /^ {0,3}\+\+\+(?:[ \t]+(.*))?$/;
const CLOSING = /^ {0,3}\+\+\+[ \t]*$/;
const QUOTE = /^ {0,3}>[ \t]?/;
// A fence may open right after a list marker.
const FENCE = /^[ \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)?(`{3,}|~{3,})(.*)$/;

export type CollapsibleSectionMatch = {
  raw: string;
  title: string;
  content: string;
};

/** `line` is where the segment starts, which tells segments apart. */
export type CollapsibleSegment =
  | { type: "markdown"; line: number; text: string }
  | {
      type: "section";
      line: number;
      title: string;
      content: string;
      quoted?: boolean;
    };

type Fence = string | null;

/** The fence that is open after `line`, given the one open before it. */
function fenceAfter(line: string, fence: Fence): Fence {
  const match = FENCE.exec(line);
  if (!match) return fence;
  const [, marker = "", rest = ""] = match;
  if (!fence) {
    return marker[0] === "`" && rest.includes("`") ? null : marker;
  }
  const closes =
    marker[0] === fence[0] && marker.length >= fence.length && !rest.trim();
  return closes ? null : fence;
}

function findClosing(lines: string[], from: number): number {
  let fence: Fence = null;
  for (let index = from; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!fence && CLOSING.test(line)) return index;
    fence = fenceAfter(line, fence);
  }
  return -1;
}

function trimBlankLines(lines: string[]) {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start]?.trim()) start += 1;
  while (end > start && !lines[end - 1]?.trim()) end -= 1;
  return lines.slice(start, end).join("\n");
}

/** The section that starts on the first line of `source`, if it is closed. */
export function matchCollapsibleSection(
  source: string,
): CollapsibleSectionMatch | null {
  const firstBreak = source.indexOf("\n");
  if (firstBreak === -1) return null;
  const opening = OPENING.exec(source.slice(0, firstBreak).replace(/\r$/, ""));
  if (!opening) return null;

  const lines = source.split("\n");
  const plain = lines.map((line) => line.replace(/\r$/, ""));
  const closing = findClosing(plain, 1);
  if (closing === -1) return null;

  const raw = lines.slice(0, closing + 1).join("\n");
  return {
    raw: closing < lines.length - 1 ? `${raw}\n` : raw,
    title: (opening[1] ?? "").trim(),
    content: trimBlankLines(plain.slice(1, closing)),
  };
}

/** Where the next closed section starts, or -1. Lines before it are not checked for fences. */
export function findCollapsibleSection(source: string): number {
  if (!source.includes("+++")) return -1;
  const openings = /^ {0,3}\+\+\+/gm;
  for (const match of source.matchAll(openings)) {
    if (matchCollapsibleSection(source.slice(match.index))) return match.index;
  }
  return -1;
}

/** A segment found inside a quote, placed back into the text around it. */
function quoted(
  segment: CollapsibleSegment,
  start: number,
): CollapsibleSegment {
  const line = start + segment.line;
  if (segment.type === "section") return { ...segment, line, quoted: true };
  return { ...segment, line, text: segment.text.replace(/^/gm, "> ") };
}

/**
 * Splits a text into its sections, including quoted ones, and the Markdown
 * around them.
 */
export function splitCollapsibleSections(
  markdown: string,
): CollapsibleSegment[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const segments: CollapsibleSegment[] = [];
  let fence: Fence = null;
  let textStart = 0;

  const pushText = (end: number) => {
    const text = lines.slice(textStart, end).join("\n");
    if (text.trim()) {
      segments.push({ type: "markdown", line: textStart, text });
    }
  };

  for (let index = 0; index < lines.length; index += 1) {
    const current = lines[index] ?? "";
    if (!fence && QUOTE.test(current)) {
      let end = index + 1;
      while (end < lines.length && QUOTE.test(lines[end] ?? "")) end += 1;
      const inner = splitCollapsibleSections(
        lines
          .slice(index, end)
          .map((line) => line.replace(QUOTE, ""))
          .join("\n"),
      );
      if (inner.some((segment) => segment.type === "section")) {
        pushText(index);
        segments.push(...inner.map((segment) => quoted(segment, index)));
        textStart = end;
      }
      index = end - 1;
      continue;
    }
    if (!fence && OPENING.test(current)) {
      const closing = findClosing(lines, index + 1);
      if (closing !== -1) {
        pushText(index);
        segments.push({
          type: "section",
          line: index,
          title: (OPENING.exec(current)?.[1] ?? "").trim(),
          content: trimBlankLines(lines.slice(index + 1, closing)),
        });
        index = closing;
        textStart = closing + 1;
        continue;
      }
    }
    fence = fenceAfter(current, fence);
  }

  pushText(lines.length);
  return segments;
}

/** Escapes content lines that would otherwise close their section early. */
export function escapeSectionContent(content: string): string {
  let fence: Fence = null;
  return content
    .split("\n")
    .map((line) => {
      if (!fence && CLOSING.test(line)) return line.replace("+", "\\+");
      fence = fenceAfter(line, fence);
      return line;
    })
    .join("\n");
}

/** For short previews: each section shrinks to its title. */
export function withoutSectionContent(markdown: string): string {
  if (!markdown.includes("+++")) return markdown;
  return splitCollapsibleSections(markdown)
    .map((segment) =>
      segment.type === "section" ? segment.title : segment.text,
    )
    .join("\n");
}
