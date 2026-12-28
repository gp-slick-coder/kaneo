import { describe, expect, it } from "vite-plus/test";
import { toPlainText } from "./to-plain-text";

describe("toPlainText", () => {
  it.each([
    [
      "## Goal\n\nShip **this** _soon_, ~~not~~ *later*",
      "Goal Ship this soon, not later",
    ],
    ["***all*** __of__ it", "all of it"],
    ["- one\n* two\n1. three\n> quoted", "one two 1. three quoted"],
    ["- [ ] open\n- [x] done", "open done"],
    ["See [the docs](https://example.com) ![shot](/a.png)", "See the docs"],
    ["<https://example.com>", "https://example.com"],
    ["| A | B |\n| --- | :-: |\n| 1 | 2 |", "A B 1 2"],
    ["above\n\n---\n\nbelow", "above below"],
    ["first\\\nsecond", "first second"],
    [
      "run `a_*b*` now\n\n```ts\nconst x = <T>y;\n```",
      "run a_*b* now const x = <T>y;",
    ],
    ["\\*literal\\* \\# 1 &lt;b&gt; &amp;", "*literal* # 1 <b> &"],
    [
      "snake_case_name, issue #12, 2 > 1, 3 * 4",
      "snake_case_name, issue #12, 2 > 1, 3 * 4",
    ],
    [
      'Ask <kaneo-mention id="u1" label="Sam"></kaneo-mention> today',
      "Ask @Sam today",
    ],
    ['By <kaneo-mention id="u1">@Sam</kaneo-mention>', "By @Sam"],
    ['<kaneo-attachment url="/f" filename="a.pdf" size="1" />', "a.pdf"],
    ['<kaneo-issue-link url="/t" issue-key="KAN-1" task-id="t" />', "KAN-1"],
    [
      '<kaneo-embed url="https://example.com" mode="embed" />',
      "https://example.com",
    ],
    [
      "<p>Old <strong>editor</strong> text</p><p>Next</p>",
      "Old editor text Next",
    ],
    ["+++ More\n\nhidden\n\n+++", "More"],
  ])("reads %j as plain text", (markdown, expected) => {
    expect(toPlainText(markdown)).toBe(expected);
  });

  it("only cleans the start of a long description", () => {
    expect(toPlainText("a ".repeat(100_000))).toHaveLength(1999);
  });

  it("does not stall on a long run of backticks", () => {
    const start = performance.now();
    toPlainText("`".repeat(2000));
    expect(performance.now() - start).toBeLessThan(500);
  });

  it.each([
    ["comment", `<!-- ${"state ".repeat(500)}-->`],
    ["image address", `![a](data:${"A".repeat(3000)})`],
    ["image tag", `<img src="data:${"A".repeat(3000)}">`],
  ])("reads past a long hidden %s", (_, hidden) => {
    expect(toPlainText(`Before ${hidden}\n\nAfter`)).toBe("Before After");
  });

  it.each([
    ["```html\n<!-- a -->\n![b](c)\n```", "<!-- a --> ![b](c)"],
    ["`<!--` opens and `-->` closes it", "<!-- opens and --> closes it"],
    ["\\<!-- shown -->", "<!-- shown -->"],
  ])("keeps markup that %j shows as text", (markdown, expected) => {
    expect(toPlainText(markdown)).toBe(expected);
  });

  it.each([
    ["a code block", `\`\`\`ts\n${"x\n".repeat(2000)}\`\`\``, "x x"],
    ["an image address", `Intro ![a](data:${"A".repeat(3000)})`, "Intro"],
    ["a tag", `Intro <img src="data:${"A".repeat(3000)}">`, "Intro"],
  ])("shows no raw syntax when the limit cuts %s", (_, markdown, start) => {
    const preview = toPlainText(markdown);
    expect(preview.startsWith(start)).toBe(true);
    expect(preview).not.toMatch(/[`<[(]/);
  });
});
