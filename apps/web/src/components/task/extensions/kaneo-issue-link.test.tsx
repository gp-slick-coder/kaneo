import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import getTask from "@/fetchers/task/get-task";
import { HttpError } from "@/lib/http-error";
import { KaneoIssueLink } from "./kaneo-issue-link";

vi.mock("@/fetchers/column/get-columns", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/project/get-project", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/task/get-task", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/task/get-task-by-ticket-id", () => ({ default: vi.fn() }));

const editors: Editor[] = [];

function show(attrs: { url: string; issueKey?: string; taskId?: string }) {
  const editor = new Editor({
    extensions: [StarterKit, KaneoIssueLink],
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "kaneoIssueLink", attrs }],
        },
      ],
    },
  });
  editors.push(editor);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditorContent editor={editor} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  for (const editor of editors.splice(0)) editor.destroy();
  vi.resetAllMocks();
});

describe("issue link chips", () => {
  it("shows a link Kaneo knows nothing about as a normal link", async () => {
    const url = "https://linear.app/acme/issue/ABC-1/title";
    show({ url, issueKey: "ABC-1" });

    const link = await screen.findByRole("link", { name: url });

    expect(link).toHaveAttribute("href", url);
    expect(link).not.toHaveClass("kaneo-issue-link-chip");
    expect(getTask).not.toHaveBeenCalled();
  });

  it("does the same for a task of another instance", async () => {
    vi.mocked(getTask).mockRejectedValue(new HttpError(404, "Task not found"));
    const url =
      "https://other.example.com/dashboard/workspace/w/project/p/task/abc";
    show({ url, taskId: "abc" });

    expect(await screen.findByRole("link", { name: url })).toHaveAttribute(
      "href",
      url,
    );
  });

  it("keeps an unreadable task of this instance a chip", async () => {
    vi.mocked(getTask).mockRejectedValue(new HttpError(403, "Forbidden"));
    show({
      url: `${window.location.origin}/dashboard/workspace/w/project/p/task/abc`,
      taskId: "abc",
    });

    await waitFor(() => expect(getTask).toHaveBeenCalled());
    expect(await screen.findByRole("link")).toHaveClass(
      "kaneo-issue-link-chip",
    );
  });
});
