import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createBaseExtensions } from "../base-extensions";
import { insertCollapsibleSection } from "./collapsible-commands";

let editor: Editor | null = null;

function createEditor(markdown = "") {
  editor = new Editor({
    element: document.body.appendChild(document.createElement("div")),
    extensions: createBaseExtensions({ placeholder: "Write something" }),
  });
  editor.commands.setContent(markdown, { contentType: "markdown" });
  return editor;
}

const names = (instance: Editor) =>
  instance.getJSON().content?.map((node) => node.type);

const toggles = (instance: Editor) =>
  Array.from(
    instance.view.dom.querySelectorAll<HTMLButtonElement>(
      ".kaneo-collapsible-toggle",
    ),
  );

const sections = (instance: Editor) =>
  Array.from(instance.view.dom.querySelectorAll(".kaneo-collapsible"));

const openStates = (instance: Editor) =>
  sections(instance).map((section) => section.classList.contains("is-open"));

afterEach(() => {
  editor?.destroy();
  editor = null;
  document.body.innerHTML = "";
});

const EXAMPLE = [
  "Users can choose a dark theme.",
  "",
  "+++ Technical details for the agent",
  "",
  "- Affected: `theme.ts`",
  "- Add a migration",
  "",
  "+++",
].join("\n");

describe("collapsible sections in Markdown", () => {
  it("parses the example into a sentence and one closed section", () => {
    const instance = createEditor(EXAMPLE);
    expect(names(instance)).toEqual(["paragraph", "collapsibleSection"]);
    const section = instance.getJSON().content?.[1];
    expect(section?.content?.map((node) => node.type)).toEqual([
      "collapsibleTitle",
      "bulletList",
    ]);
    expect(section?.content?.[0].content?.[0].text).toBe(
      "Technical details for the agent",
    );
    expect(openStates(instance)).toEqual([false]);
    expect(instance.getMarkdown()).toBe(EXAMPLE);
  });

  it("round-trips lists, headings, code, tables, images and task lists", () => {
    const markdown = [
      "+++ Everything **bold** `code`",
      "",
      "## Heading",
      "",
      "1. One",
      "2. Two",
      "",
      "```ts",
      "const a = 1;",
      "+++",
      "```",
      "",
      "![Diagram](https://kaneo.app/diagram.png)",
      "",
      "- [ ] Draft",
      "- [x] Review",
      "",
      "> Quote",
      "",
      "| Name  | Status |",
      "| ----- | ------ |",
      "| Board | Done   |",
      "",
      "+++",
    ].join("\n");
    const instance = createEditor(markdown);
    expect(names(instance)).toEqual(["collapsibleSection"]);
    expect(
      instance.getJSON().content?.[0].content?.map((node) => node.type),
    ).toEqual([
      "collapsibleTitle",
      "heading",
      "orderedList",
      "codeBlock",
      "image",
      "taskList",
      "blockquote",
      "table",
    ]);
    const saved = instance.getMarkdown();
    instance.commands.setContent(saved, { contentType: "markdown" });
    expect(instance.getMarkdown()).toBe(saved);
    expect(saved).toContain("```ts\nconst a = 1;\n+++\n```");
    expect(saved.endsWith("\n\n+++")).toBe(true);
  });

  it("keeps several sections and the text around them apart", () => {
    const markdown = [
      "Before",
      "",
      "+++ First",
      "",
      "One",
      "",
      "+++",
      "",
      "Between",
      "",
      "+++ Second",
      "",
      "Two",
      "",
      "+++",
      "",
      "After",
    ].join("\n");
    const instance = createEditor(markdown);
    expect(names(instance)).toEqual([
      "paragraph",
      "collapsibleSection",
      "paragraph",
      "collapsibleSection",
      "paragraph",
    ]);
    expect(instance.getMarkdown()).toBe(markdown);

    toggles(instance)[1].click();
    expect(openStates(instance)).toEqual([false, true]);
  });

  it.each([
    ["without blank lines", "Before\n+++ T\nBody\n+++\nAfter"],
    ["with CRLF", "Before\r\n+++ T\r\nBody\r\n+++\r\nAfter"],
  ])("reads hand-written text %s", (_, markdown) => {
    const instance = createEditor(markdown);
    expect(names(instance)).toEqual([
      "paragraph",
      "collapsibleSection",
      "paragraph",
    ]);
  });

  it.each([
    ["inside a code block", "```\n+++ T\nBody\n+++\n```"],
    ["without a closing line", "+++ T\n\nBody"],
    ["closed only inside a code block", "+++ T\n\n```\n+++\n```"],
  ])("leaves +++ %s as it is", (_, markdown) => {
    const instance = createEditor(markdown);
    expect(names(instance)).not.toContain("collapsibleSection");
    const saved = instance.getMarkdown();
    expect(saved).toContain("+++");
    instance.commands.setContent(saved, { contentType: "markdown" });
    expect(instance.getMarkdown()).toBe(saved);
  });

  it.each([
    ["directly after a list", "- item\n+++ T\nBody\n+++"],
    ["inside a list item", "- item\n\n  +++ T\n\n  Body\n\n  +++"],
    ["inside a quote", "> +++ T\n> Body\n> +++"],
  ])("builds a valid document for a section %s", (_, markdown) => {
    const instance = createEditor(markdown);
    expect(() => instance.state.doc.check()).not.toThrow();
    expect(instance.getText()).toContain("Body");
  });

  it("escapes a closing line typed into the content", () => {
    const instance = createEditor("+++ T\n\nBody\n\nLast\n\n+++");
    let at = 0;
    instance.state.doc.descendants((node, pos) => {
      if (node.text === "Body") at = pos;
    });
    instance.commands.insertContentAt({ from: at, to: at + 4 }, "+++");
    const saved = instance.getMarkdown();
    expect(saved).toBe("+++ T\n\n\\+++\n\nLast\n\n+++");
    instance.commands.setContent(saved, { contentType: "markdown" });
    expect(names(instance)).toEqual(["collapsibleSection"]);
    expect(instance.getText()).toContain("+++");
    expect(instance.getText()).toContain("Last");
  });

  it("round-trips a section without a title or content", () => {
    const instance = createEditor("+++\n\n+++");
    expect(names(instance)).toEqual(["collapsibleSection"]);
    expect(instance.getMarkdown()).toBe("+++\n\n+++");
  });
});

describe("opening and closing", () => {
  it("toggles without changing or updating the document", async () => {
    const instance = createEditor(EXAMPLE);
    const onUpdate = vi.fn();
    instance.on("update", onUpdate);
    const before = instance.getJSON();

    toggles(instance)[0].click();
    expect(openStates(instance)).toEqual([true]);
    expect(toggles(instance)[0].getAttribute("aria-expanded")).toBe("false");
    await Promise.resolve();
    toggles(instance)[0].click();

    expect(openStates(instance)).toEqual([false]);
    expect(instance.getJSON()).toEqual(before);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("works for read-only users", () => {
    const instance = createEditor(EXAMPLE);
    instance.setEditable(false);
    toggles(instance)[0].click();
    expect(openStates(instance)).toEqual([true]);
  });

  it("stays open while its content is edited and closes on reload", () => {
    const instance = createEditor(EXAMPLE);
    toggles(instance)[0].click();
    instance.commands.insertContentAt(1, "New ");
    expect(openStates(instance)).toEqual([true]);

    instance.commands.setContent(EXAMPLE, { contentType: "markdown" });
    expect(openStates(instance)).toEqual([false]);
  });

  it("starts typing after a section that ends the text", () => {
    const instance = createEditor(EXAMPLE);
    expect(instance.state.selection.$head.parent.type.name).toBe("doc");
    type(instance, "After");
    expect(instance.getMarkdown()).toBe(`${EXAMPLE}\n\nAfter`);
  });

  it("keeps the cursor out of closed content", () => {
    const instance = createEditor("+++ T\n\nHidden\n\n+++\n\nAfter");
    const titleEnd = 3;
    instance.commands.setTextSelection(titleEnd);
    instance.commands.setTextSelection(titleEnd + 3);
    expect(instance.state.selection.$head.parent.textContent).toBe("After");
    instance.commands.setTextSelection(titleEnd + 3);
    expect(instance.state.selection.head).toBe(titleEnd);
  });
});

function press(instance: Editor, key: string) {
  instance.view.dom.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
}

function type(instance: Editor, text: string) {
  for (const char of text) {
    const { from, to } = instance.state.selection;
    const handled = instance.view.someProp("handleTextInput", (handler) =>
      handler(instance.view, from, to, char, () =>
        instance.state.tr.insertText(char, from, to),
      ),
    );
    if (!handled) instance.commands.insertContent(char);
  }
}

describe("editing sections", () => {
  it.each([
    ["an empty text", "", 1],
    ["a heading", "## Head", 3],
    ["an empty list item", "- a\n- ", 6],
    ["a quote", "> a", 3],
    ["a table cell", "| a |\n| - |\n| b |", 4],
  ])("inserts an open section from %s", (_, markdown, at) => {
    const instance = createEditor(markdown);
    instance.commands.setTextSelection(at);
    expect(insertCollapsibleSection(instance)).toBe(true);
    expect(() => instance.state.doc.check()).not.toThrow();
    expect(openStates(instance)).toEqual([true]);
    expect(instance.state.selection.$from.parent.type.name).toBe(
      "collapsibleTitle",
    );
  });

  it("creates one by typing and leaves it with a closing line", () => {
    const instance = createEditor();
    type(instance, "+++ Title");
    press(instance, "Enter");
    type(instance, "Body");
    press(instance, "Enter");
    type(instance, "+++");
    press(instance, "Enter");
    type(instance, "After");
    expect(instance.getMarkdown()).toBe("+++ Title\n\nBody\n\n+++\n\nAfter");
    expect(openStates(instance)).toEqual([true]);
  });

  it("leaves an open section from an empty last line", () => {
    const instance = createEditor("+++ T\n\nBody\n\n+++");
    toggles(instance)[0].click();
    instance.commands.setTextSelection(9);
    press(instance, "Enter");
    press(instance, "Enter");
    expect(names(instance)).toEqual(["collapsibleSection", "paragraph"]);
    expect(instance.getJSON().content?.[0].content).toHaveLength(2);
  });

  it("continues after a closed section on Enter in its title", () => {
    const instance = createEditor("+++ T\n\nHidden\n\n+++");
    instance.commands.setTextSelection(3);
    press(instance, "Enter");
    type(instance, "After");
    expect(instance.getMarkdown()).toBe("+++ T\n\nHidden\n\n+++\n\nAfter");
  });

  it("splits an open title into the content on Enter", () => {
    const instance = createEditor("+++ TitleBody\n\n+++");
    toggles(instance)[0].click();
    instance.commands.setTextSelection(7);
    press(instance, "Enter");
    expect(instance.getMarkdown()).toBe("+++ Title\n\nBody\n\n+++");
  });

  it("keeps hidden text out of the title on forward delete", () => {
    const instance = createEditor("+++ T\n\nHidden\n\n+++");
    instance.commands.setTextSelection(3);
    press(instance, "Delete");
    expect(instance.getMarkdown()).toBe("+++ T\n\nHidden\n\n+++");
  });

  it("unwraps on Backspace at the start of the title without losing text", () => {
    const instance = createEditor("+++ T\n\nHidden\n\n+++");
    instance.commands.setTextSelection(2);
    press(instance, "Backspace");
    expect(instance.getMarkdown()).toBe("T\n\nHidden");
  });
});

describe("sections the +++ syntax cannot save", () => {
  const pasted = (instance: Editor, markdown: string) =>
    instance.markdown!.parse(markdown).content!;

  const positionAfter = (instance: Editor, text: string) => {
    let found = 0;
    instance.state.doc.descendants((node, pos) => {
      if (node.text === text) found = pos + node.nodeSize;
    });
    return found;
  };

  function expectStable(instance: Editor) {
    const saved = instance.getMarkdown();
    instance.commands.setContent(saved, { contentType: "markdown" });
    expect(instance.getMarkdown()).toBe(saved);
    return saved;
  }

  it.each([
    ["an open section", "+++ Out\n\nbefore\n\nrest\n\n+++"],
    ["a list inside a section", "+++ Out\n\n- before\n\n+++"],
  ])("turns one pasted into %s into plain blocks", (_, markdown) => {
    const instance = createEditor(markdown);
    toggles(instance)[0].click();
    instance.commands.setTextSelection(positionAfter(instance, "before"));
    instance.commands.insertContent(pasted(instance, "+++ In\n\nnotes\n\n+++"));
    type(instance, "!");

    expect(() => instance.state.doc.check()).not.toThrow();
    expect(sections(instance)).toHaveLength(1);
    const saved = expectStable(instance);
    expect(saved).toContain("In");
    expect(saved).toContain("notes!");
    expect(saved).not.toContain("\\+++");
  });

  it("keeps title and content of one pasted into a table cell", () => {
    const instance = createEditor("| a |\n| - |\n| cell |");
    instance.commands.setTextSelection(positionAfter(instance, "cell"));
    instance.commands.insertContent(pasted(instance, "+++ In\n\nnotes\n\n+++"));

    expect(sections(instance)).toHaveLength(0);
    const saved = expectStable(instance);
    expect(saved).toContain("In");
    expect(saved).toContain("notes");
    expect(saved).not.toContain("+++");
  });

  it("keeps a quoted section inside a section, which saves as it is", () => {
    const markdown = "+++ A\n\n> +++ B\n>\n> x\n>\n> +++\n\n+++";
    const instance = createEditor(markdown);
    instance.commands.insertContentAt(2, "New ");
    expect(sections(instance)).toHaveLength(2);
    expectStable(instance);
  });

  it("does not report an update when loaded text has to be unwrapped", () => {
    const instance = createEditor();
    const onUpdate = vi.fn();
    instance.on("update", onUpdate);
    // Indented far enough not to close the outer section.
    instance.commands.setContent(
      "+++ A\n\n1000. x\n\n      +++ B\n\n      y\n\n      +++\n\n+++",
      { contentType: "markdown", emitUpdate: false },
    );
    expect(sections(instance)).toHaveLength(1);
    expect(instance.getText()).toContain("y");
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
