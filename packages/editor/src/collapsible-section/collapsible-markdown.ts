/**
 * The `+++` syntax of collapsible sections, shared by the editor and the mobile
 * renderer. This module must stay free of editor imports.
 *
 *     +++ Title
 *
 *     Content
 *
 *     +++
 */
const OPENING = /^ {0,3}\+\+\+(?:[ \t]+(.*))?$/;
const CLOSING = /^ {0,3}\+\+\+[ \t]*$/;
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
  | { type: "section"; line: number; title: string; content: string };

type Fence = string | null;

/** The fence that is open after `line`, given the one open before it. */
function fenceAfter(line: string, fence: Fence): Fence {
  const match = FENCE.exec(line);
  if (!match) return fence;
  const [, marker, rest] = match;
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
    if (!fence && CLOSING.test(lines[index])) return index;
    fence = fenceAfter(lines[index], fence);
  }
  return -1;
}

function trimBlankLines(lines: string[]) {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start += 1;
  while (end > start && !lines[end - 1].trim()) end -= 1;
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

/** Splits a text into its top-level sections and the Markdown around them. */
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
    if (!fence && OPENING.test(lines[index])) {
      const closing = findClosing(lines, index + 1);
      if (closing !== -1) {
        pushText(index);
        segments.push({
          type: "section",
          line: index,
          title: (OPENING.exec(lines[index])?.[1] ?? "").trim(),
          content: trimBlankLines(lines.slice(index + 1, closing)),
        });
        index = closing;
        textStart = closing + 1;
        continue;
      }
    }
    fence = fenceAfter(lines[index], fence);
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
