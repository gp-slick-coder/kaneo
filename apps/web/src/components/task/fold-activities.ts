export const COLLAPSED_ACTIVITY_COUNT = 5;

// Comments stay visible when folded; only the older non-comment entries are
// hidden, so a discussion is never cut apart.
export function foldActivities<T>(
  activities: T[],
  {
    expanded,
    isComment,
    keep = COLLAPSED_ACTIVITY_COUNT,
  }: { expanded: boolean; isComment: (activity: T) => boolean; keep?: number },
) {
  let entries = 0;
  const hidden = new Set<number>();
  for (let index = activities.length - 1; index >= 0; index--) {
    if (isComment(activities[index])) continue;
    entries++;
    if (entries > keep) hidden.add(index);
  }

  const visible = expanded
    ? activities
    : activities.filter((_, index) => !hidden.has(index));

  return { visible, hiddenCount: hidden.size };
}
