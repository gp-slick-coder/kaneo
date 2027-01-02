import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useRef } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import getColumns from "@/fetchers/column/get-columns";
import getGithubPreview from "@/fetchers/link-preview/get-github-preview";
import getProject from "@/fetchers/project/get-project";
import getTaskByTicketId from "@/fetchers/task/get-task-by-ticket-id";
import { HttpError } from "@/lib/http-error";
import { LinkPreviewLayer } from "./link-preview-layer";

vi.mock("@/fetchers/column/get-columns", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/link-preview/get-github-preview", () => ({
  default: vi.fn(),
}));
vi.mock("@/fetchers/project/get-project", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/task/get-task", () => ({ default: vi.fn() }));
vi.mock("@/fetchers/task/get-task-by-ticket-id", () => ({ default: vi.fn() }));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "active-workspace" } }),
}));

const pullRequest = "https://github.com/owner/repo/pull/20";

function Text({ enabled = true }: { enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref}>
      <LinkPreviewLayer containerRef={ref} enabled={enabled} />
      <a href={pullRequest}>PR #20</a>
      <a href="/acme/task/KAN-12/title">the task</a>
    </div>
  );
}

function show(enabled?: boolean) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Text enabled={enabled} />
    </QueryClientProvider>,
  );
}

async function hover(name: string, pointerType = "mouse") {
  const event = new MouseEvent("pointerover", { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  fireEvent(screen.getByRole("link", { name }), event);
  // One step for the delay, then one for each request that follows another.
  for (let step = 0; step < 3; step++) {
    await act(() => vi.advanceTimersByTimeAsync(500));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(getGithubPreview).mockResolvedValue({
    kind: "pull_request",
    repository: "owner/repo",
    number: 20,
    title: "Merge finished pull requests automatically",
    state: "merged",
    author: { login: "agent", avatarUrl: "https://example.com/a.png" },
    createdAt: new Date(Date.now() - 35 * 60_000).toISOString(),
    changes: { additions: 8549, deletions: 170, files: 38 },
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("link previews", () => {
  it("shows what is behind a GitHub link while it is hovered", async () => {
    show();
    expect(getGithubPreview).not.toHaveBeenCalled();

    await hover("PR #20");

    expect(getGithubPreview).toHaveBeenCalledWith(
      "active-workspace",
      pullRequest,
    );
    expect(
      screen.getByText("Merge finished pull requests automatically"),
    ).toBeInTheDocument();
    expect(screen.getByText("owner/repo #20")).toBeInTheDocument();
    expect(screen.getByText("+8,549")).toBeInTheDocument();
    expect(screen.getByText("38 files")).toBeInTheDocument();
    expect(screen.getByText("Merged")).toBeInTheDocument();

    fireEvent.pointerOut(screen.getByRole("link", { name: "PR #20" }));
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(screen.queryByText("owner/repo #20")).not.toBeInTheDocument();
  });

  it("shows a task behind its short link, with its column", async () => {
    vi.mocked(getTaskByTicketId).mockResolvedValue({
      id: "task",
      title: "Fix the board",
      number: 12,
      status: "waiting",
      columnId: "column",
      priority: "high",
      assigneeName: "Robin",
      projectId: "project",
      workspaceId: "workspace",
    } as Awaited<ReturnType<typeof getTaskByTicketId>>);
    vi.mocked(getProject).mockResolvedValue({
      slug: "kan",
    } as Awaited<ReturnType<typeof getProject>>);
    vi.mocked(getColumns).mockResolvedValue([
      { id: "column", slug: "waiting", name: "Waiting for review" },
    ] as Awaited<ReturnType<typeof getColumns>>);
    show();

    await hover("the task");

    expect(getTaskByTicketId).toHaveBeenCalledWith("KAN-12", "acme");
    for (const text of [
      "KAN-12",
      "Fix the board",
      "Waiting for review",
      "High",
      "Robin",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("shows no card for a link without access", async () => {
    vi.mocked(getGithubPreview).mockRejectedValue(
      new HttpError(404, "Preview not available"),
    );
    show();

    await hover("PR #20");

    expect(getGithubPreview).toHaveBeenCalledOnce();
    expect(
      document.querySelector('[data-slot="preview-card-content"]'),
    ).toBeNull();
  });

  it("does nothing on touch or outside a workspace", async () => {
    show();
    await hover("PR #20", "touch");
    cleanup();
    show(false);
    await hover("PR #20");

    expect(getGithubPreview).not.toHaveBeenCalled();
  });
});
