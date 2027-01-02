import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { getTaskPath } from "@/lib/task-link";
import { parseTaskUrl } from "./parse-task-url";

const origin = window.location.origin;

afterEach(() => vi.unstubAllEnvs());

describe("parseTaskUrl", () => {
  it("reads both links that Kaneo writes", () => {
    const input = {
      workspaceId: "ws",
      workspace: { id: "ws", slug: "acme" },
      projectId: "project",
      taskId: "abc123",
      taskNumber: 12,
      title: "Fix the board",
    };

    expect(parseTaskUrl(`${origin}${getTaskPath(input)}`)).toEqual({
      taskId: "abc123",
    });
    const short = getTaskPath({
      ...input,
      workspaceProjects: [{ id: "project", slug: "KAN" }],
    });
    expect(short).toBe("/acme/task/KAN-12/fix-the-board");
    expect(parseTaskUrl(`${origin}${short}`)).toEqual({
      workspaceSlug: "acme",
      ticketId: "KAN-12",
    });
    expect(parseTaskUrl("/acme/task/%C3%84B-3")).toEqual({
      workspaceSlug: "acme",
      ticketId: "ÄB-3",
    });
  });

  it.each([
    "https://linear.app/acme/issue/ABC-1/title",
    "https://other.example.com/acme/task/KAN-12",
    "/dashboard/task/KAN-12",
    "/acme/task/not-a-ticket",
    "/acme/settings",
    "acme/task/KAN-12",
  ])("ignores %s", (url) => {
    expect(parseTaskUrl(url)).toBeNull();
  });

  it("knows the configured app URL, with its path prefix", () => {
    vi.stubEnv("VITE_APP_URL", "https://example.com/kaneo");

    expect(parseTaskUrl("https://example.com/kaneo/acme/task/KAN-1")).toEqual({
      workspaceSlug: "acme",
      ticketId: "KAN-1",
    });
    expect(parseTaskUrl("https://example.com/acme/task/KAN-1")).toBeNull();
  });
});
