export type GithubLink = {
  url: string;
  /** The same for every way of writing a link to one item. */
  key: string;
};

const ITEM_PATH =
  /^\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/(?:issues|pull)\/([1-9]\d{0,9})(?:\/|$)/;

// The API accepts the same URLs, see
// apps/api/src/link-preview/parse-github-url.ts.
export function parseGithubUrl(value: string): GithubLink | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.host !== "github.com" && url.host !== "www.github.com") return null;
    const [, owner, repo, number] = url.pathname.match(ITEM_PATH) ?? [];
    if (!owner || !repo || !number) return null;
    return {
      url: url.href,
      key: `${owner}/${repo}#${number}`.toLowerCase(),
    };
  } catch {
    return null;
  }
}
