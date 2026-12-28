// Drops entries an earlier page already returned. A server that ignores the
// page then yields an empty page, which ends the import instead of looping.
export function onlyNewItems<T>(
  load: (page: number) => Promise<T[]>,
  key: (item: T) => number,
) {
  const seen = new Set<number>();
  return async (page: number) =>
    (await load(page)).filter((item) => {
      if (seen.has(key(item))) return false;
      seen.add(key(item));
      return true;
    });
}
