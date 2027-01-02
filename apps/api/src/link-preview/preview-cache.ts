import type { GithubPreview } from "./response";

export const PREVIEW_CACHE_TTL_MS = 60_000;
const MAX_ENTRIES = 500;

const entries = new Map<
  string,
  { expiresAt: number; value: Promise<GithubPreview | null | undefined> }
>();

// Per instance, and also holds misses. Callers must authorize the request
// before they read: an entry says nothing about who may see it. A load that
// resolves to undefined got no answer and is not kept, because the next caller
// may be able to ask.
export function cachedPreview(
  key: string,
  load: () => Promise<GithubPreview | null | undefined>,
) {
  const hit = entries.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const value = load();
  entries.delete(key);
  entries.set(key, { expiresAt: Date.now() + PREVIEW_CACHE_TTL_MS, value });
  const oldest = entries.keys().next().value;
  if (entries.size > MAX_ENTRIES && oldest !== undefined) {
    entries.delete(oldest);
  }
  void value.then((preview) => {
    if (preview === undefined && entries.get(key)?.value === value) {
      entries.delete(key);
    }
  });
  return value;
}

export function clearPreviewCache() {
  entries.clear();
}
