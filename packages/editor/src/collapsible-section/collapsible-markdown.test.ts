import { describe, expect, it } from "vite-plus/test";
import { splitCollapsibleSections } from "./collapsible-markdown";

describe("splitCollapsibleSections", () => {
  it("splits sections from the text around them", () => {
    expect(
      splitCollapsibleSections("A\n+++ One\n\n- x\n\n+++\nB\n+++ Two\ny\n+++"),
    ).toEqual([
      { type: "markdown", line: 0, text: "A" },
      { type: "section", line: 1, title: "One", content: "- x" },
      { type: "markdown", line: 6, text: "B" },
      { type: "section", line: 7, title: "Two", content: "y" },
    ]);
  });

  it("finds quoted sections and keeps the text around them quoted", () => {
    expect(
      splitCollapsibleSections("A\n> intro\n> +++ T\n> - x\n> +++\nB"),
    ).toEqual([
      { type: "markdown", line: 0, text: "A" },
      { type: "markdown", line: 1, text: "> intro" },
      { type: "section", line: 2, title: "T", content: "- x", quoted: true },
      { type: "markdown", line: 5, text: "B" },
    ]);
  });

  it("finds a section inside a list item", () => {
    expect(
      splitCollapsibleSections("- item\n\n  +++ T\n\n  x\n\n  +++"),
    ).toEqual([
      { type: "markdown", line: 0, text: "- item\n" },
      { type: "section", line: 2, title: "T", content: "  x" },
    ]);
  });

  it.each([
    "> +++ T\n> x",
    "> ```\n> +++ T\n> x\n> +++\n> ```",
    "```\n+++ T\nx\n+++\n```",
    "~~~~\n~~~\n+++ T\n+++\n~~~~",
    "+++ T\nx",
    "    +++ T\n    x\n    +++",
    "- ```\n  +++ T\n  x\n  +++\n  ```",
  ])("keeps %j as plain text", (markdown) => {
    expect(splitCollapsibleSections(markdown)).toEqual([
      { type: "markdown", line: 0, text: markdown },
    ]);
  });

  it("ignores a closing line inside a code block in the content", () => {
    expect(splitCollapsibleSections("+++ T\n```\n+++\n```\n+++")).toEqual([
      { type: "section", line: 0, title: "T", content: "```\n+++\n```" },
    ]);
  });
});
