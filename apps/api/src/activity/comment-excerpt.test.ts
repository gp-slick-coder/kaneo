import { describe, expect, it } from "vite-plus/test";
import { commentExcerpt } from "./comment-excerpt";

describe("commentExcerpt", () => {
  it("keeps mention and link text without markup or images", () => {
    expect(
      commentExcerpt(
        '<kaneo-mention id="u">@Mira</kaneo-mention>\n![shot](https://x.test/a.png) [the docs](https://x.test)',
      ),
    ).toBe("@Mira the docs");
  });

  it("names mentioned people and drops formatting characters", () => {
    expect(
      commentExcerpt(
        '## Review\n\n**Done** by <kaneo-mention id="u" label="Mira"></kaneo-mention>',
      ),
    ).toBe("Review Done by @Mira");
  });

  it("keeps surrogate pairs intact at the excerpt boundary", () => {
    const prefix = "a".repeat(238);
    expect(commentExcerpt(`${prefix}😀tail`)).toBe(`${prefix}😀…`);
    const atLimit = "😀".repeat(240);
    expect(commentExcerpt(atLimit)).toBe(atLimit);
  });

  it("returns null when nothing readable is left", () => {
    expect(commentExcerpt("![only](https://x.test/a.png)")).toBeNull();
  });

  it("shows only the title of a collapsed section", () => {
    expect(
      commentExcerpt(
        "Before\n\n+++ Server logs\n\nstack trace\n\n+++\n\nAfter",
      ),
    ).toBe("Before Server logs After");
  });

  it("keeps plus signs that do not form a section", () => {
    expect(commentExcerpt("```\n+++ a\nb\n+++\n```")).toBe("+++ a b +++");
    expect(commentExcerpt("+++ never closed")).toBe("+++ never closed");
  });
});
