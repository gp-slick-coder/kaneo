import { describe, expect, it } from "vite-plus/test";
import { parseGithubUrl } from "./parse-github-url";

describe("parseGithubUrl", () => {
  it("knows one item behind its different links", () => {
    for (const url of [
      "https://github.com/Owner/repo.js/pull/20",
      "http://www.github.com/owner/repo.js/issues/20/",
      "https://github.com/owner/repo.js/pull/20/files#diff",
    ]) {
      expect(parseGithubUrl(url)?.key).toBe("owner/repo.js#20");
    }
  });

  it.each([
    "https://github.com/owner/repo",
    "https://github.com/owner/repo/commit/abc123",
    "https://github.com/owner/repo/pull/0",
    "https://github.com.example.com/owner/repo/pull/1",
    "https://example.com/owner/repo/pull/1",
    "obsidian://github.com/owner/repo/pull/1",
    "not a url",
  ])("ignores %s", (url) => {
    expect(parseGithubUrl(url)).toBeNull();
  });
});
