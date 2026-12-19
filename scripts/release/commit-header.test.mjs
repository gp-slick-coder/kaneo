import assert from "node:assert/strict";
import { test } from "node:test";
import { breakingHeaderPattern, headerPattern } from "./commit-header.mjs";
import { parseSubject } from "./notes.mjs";

const headers = [
  ["feat: add boards", "feat", undefined, "add boards"],
  ["GH-7: fix(api): keep order", "fix", "api", "keep order"],
  ["GH-12: feat(web)!: drop old view", "feat", "web", "drop old view"],
  ["KAN-3: docs: explain setup", "docs", undefined, "explain setup"],
];

test("commitlint/analyzer and release notes read the same headers", () => {
  for (const [header, type, scope, subject] of headers) {
    const [, matchedType, matchedScope, matchedSubject] =
      headerPattern.exec(header) ?? [];
    assert.deepEqual(
      [matchedType, matchedScope, matchedSubject],
      [type, scope, subject],
    );
    const parsed = parseSubject(header);
    assert.deepEqual(
      [parsed?.type, parsed?.scope ?? undefined, parsed?.description],
      [type, scope, subject],
    );
  }
});

test("only a bang marks a breaking header", () => {
  assert.ok(breakingHeaderPattern.test("GH-12: feat(web)!: drop old view"));
  assert.ok(!breakingHeaderPattern.test("GH-7: fix(api): keep order"));
  assert.equal(parseSubject("GH-12: feat!: drop")?.bang, true);
});

test("a lowercase or misplaced ticket is not a prefix", () => {
  assert.equal(headerPattern.exec("gh-7: feat: x"), null);
  assert.equal(parseSubject("feat: GH-7: x")?.description, "GH-7: x");
});
