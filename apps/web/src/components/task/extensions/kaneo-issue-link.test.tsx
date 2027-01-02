import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import getColumns from "@/fetchers/column/get-columns";
import getProject from "@/fetchers/project/get-project";
import getTask from "@/fetchers/task/get-task";
import { HttpError } from "@/lib/http-error";
import { KaneoIssueLink } from "./kaneo-issue-link";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/components/providers/auth-provider/hooks/use-auth", () => ({
  default: () => ({ user: auth.user }),
}));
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
  const client = new QueryClient({
    defaultOptions: { queries: { retry: 1, retryDelay: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <EditorContent editor={editor} />
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  auth.user = { id: "user" };
});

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

  it("asks for no task when nobody is signed in, as on a public board", async () => {
    auth.user = null;
    const url = `${window.location.origin}/dashboard/workspace/w/project/p/task/abc`;
    show({ url, issueKey: "ABC-1", taskId: "abc" });

    const link = await screen.findByRole("link", { name: url });

    expect(link).toHaveAttribute("href", url);
    expect(link).not.toHaveClass("kaneo-issue-link-chip");
    expect(getTask).not.toHaveBeenCalled();
    expect(getProject).not.toHaveBeenCalled();
    expect(getColumns).not.toHaveBeenCalled();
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

  it("keeps what it loaded when a refresh fails", async () => {
    vi.mocked(getTask).mockResolvedValue({
      id: "abc",
      title: "Fix the board",
      status: "to-do",
      projectId: "p",
      workspaceId: "w",
    } as Awaited<ReturnType<typeof getTask>>);
    // Another host, as after a domain change: losing the task would show a URL.
    const url =
      "https://old.example.com/dashboard/workspace/w/project/p/task/abc";
    const client = show({ url, taskId: "abc" });
    await screen.findByText("Fix the board");

    vi.mocked(getTask).mockRejectedValue(new HttpError(500, "Unavailable"));
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["task", "abc"] });
      // TanStack Query tells its observers in a later task.
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    // The chip retries like the rest of the app.
    expect(getTask).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("link")).toHaveClass("kaneo-issue-link-chip");
    expect(screen.getByText("Fix the board")).toBeInTheDocument();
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
