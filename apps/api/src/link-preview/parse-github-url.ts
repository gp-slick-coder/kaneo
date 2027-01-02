export type GithubItemRef = { owner: string; repo: string; number: number };

const ITEM_PATH =
  /^\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/(?:issues|pull)\/([1-9]\d{0,9})(?:\/|$)/;

// The web app recognizes the same URLs in
// apps/web/src/components/link-preview/parse-github-url.ts.
export function parseGithubUrl(value: string): GithubItemRef | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.host !== "github.com" && url.host !== "www.github.com") return null;
    const match = url.pathname.match(ITEM_PATH);
    const [, owner, repo, number] = match ?? [];
    if (!owner || !repo || !number || repo === "." || repo === "..") {
      return null;
    }
    return { owner, repo, number: Number(number) };
  } catch {
    return null;
  }
}
