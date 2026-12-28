import { Editor, type JSONContent } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { createBaseExtensions } from "./base-extensions";

const paragraph = (text: string): JSONContent => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

function list(type: string, itemType = "listItem"): JSONContent {
  return {
    type,
    content: ["one", "two"].map((text) => ({
      type: itemType,
      content: [paragraph(text)],
    })),
  };
}

function tableWith(content: JSONContent[]): JSONContent {
  const row = (type: string, blocks: JSONContent[]) => ({
    type: "tableRow",
    content: [{ type, content: blocks }],
  });
  return {
    type: "doc",
    content: [
      {
        type: "table",
        content: [
          row("tableHeader", [paragraph("Head")]),
          row("tableCell", content),
        ],
      },
    ],
  };
}

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

/** Saves the table, reopens it and saves again. */
function roundTrip(content: JSONContent[]) {
  editor = new Editor({
    extensions: createBaseExtensions({ placeholder: "" }),
  });
  editor.commands.setContent(tableWith(content));
  const saved = editor.getMarkdown();
  editor.commands.setContent(saved, { contentType: "markdown" });
  return [saved, editor.getMarkdown()];
}

describe("lists in table cells", () => {
  it.each([
    ["bulletList", "- one<br>- two"],
    ["orderedList", "1. one<br>2. two"],
  ])("keeps a %s between other blocks on separate lines", (type, items) => {
    const results = roundTrip([
      paragraph("intro"),
      list(type),
      paragraph("outro"),
    ]);
    for (const markdown of results)
      expect(markdown).toContain(`| intro<br>${items}<br>outro |`);
  });

  it("keeps task items apart", () => {
    const [saved] = roundTrip([
      paragraph("intro"),
      list("taskList", "taskItem"),
    ]);
    expect(saved).toContain("intro<br>- [ ] one<br>- [ ] two");
  });

  it("keeps a list that is alone in its cell unchanged", () => {
    for (const markdown of roundTrip([list("bulletList")]))
      expect(markdown).toContain("| - one<br>- two |");
  });
});
