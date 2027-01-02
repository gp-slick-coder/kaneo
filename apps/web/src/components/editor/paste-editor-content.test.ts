import type { EditorView } from "@tiptap/pm/view";
import { describe, expect, it, vi } from "vite-plus/test";
import { pasteEditorContent } from "./paste-editor-content";

vi.mock("@/lib/paste-markdown", () => ({ pasteMarkdown: () => false }));

function paste(text: string) {
  const create = vi.fn(() => "chip");
  const view = {
    state: {
      schema: { nodes: { kaneoIssueLink: { create } } },
      tr: { replaceSelectionWith: vi.fn() },
    },
    dispatch: vi.fn(),
  } as unknown as EditorView;
  const event = {
    clipboardData: { files: [], getData: () => text },
    preventDefault: vi.fn(),
  } as unknown as ClipboardEvent;

  return {
    handled: pasteEditorContent(view, event, vi.fn(), vi.fn()),
    create,
  };
}

describe("pasting a link", () => {
  it("turns a task of this instance into a chip", () => {
    const url = `${window.location.origin}/dashboard/workspace/w/project/p/task/abc123`;

    const { handled, create } = paste(url);

    expect(handled).toBe(true);
    expect(create).toHaveBeenCalledWith({
      url,
      issueKey: "",
      taskId: "abc123",
    });
  });

  it.each([
    "https://linear.app/acme/issue/ABC-1/title",
    "https://other.example.com/dashboard/workspace/w/project/p/task/abc123",
    "https://github.com/owner/repo/pull/1",
  ])("leaves %s a normal link", (url) => {
    const { handled, create } = paste(url);

    expect(handled).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });
});
