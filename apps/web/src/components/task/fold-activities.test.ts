import { describe, expect, it } from "vite-plus/test";
import { foldActivities } from "./fold-activities";

type Entry = { id: string; comment?: boolean };

const isComment = (entry: Entry) => Boolean(entry.comment);
const ids = (result: ReturnType<typeof foldActivities<Entry>>) =>
  result.visible.map(({ item }) => item.id);

function entries(count: number): Entry[] {
  return Array.from({ length: count }, (_, i) => ({ id: `e${i + 1}` }));
}

describe("foldActivities", () => {
  it("shows everything when there are five entries or fewer", () => {
    const result = foldActivities(entries(5), { expanded: false, isComment });

    expect(ids(result)).toEqual(["e1", "e2", "e3", "e4", "e5"]);
    expect(result.hiddenCount).toBe(0);
  });

  it("keeps the five newest entries when folded", () => {
    const result = foldActivities(entries(8), { expanded: false, isComment });

    expect(ids(result)).toEqual(["e4", "e5", "e6", "e7", "e8"]);
    expect(result.visible[0].index).toBe(3);
    expect(result.hiddenCount).toBe(3);
  });

  it("shows everything when expanded but still reports the folded count", () => {
    const result = foldActivities(entries(8), { expanded: true, isComment });

    expect(result.visible).toHaveLength(8);
    expect(result.hiddenCount).toBe(3);
  });

  it("keeps every comment and does not count it toward the five", () => {
    const list: Entry[] = [
      { id: "c1", comment: true },
      ...entries(3),
      { id: "c2", comment: true },
      { id: "e4" },
      { id: "e5" },
      { id: "e6" },
      { id: "c3", comment: true },
    ];

    const result = foldActivities(list, { expanded: false, isComment });

    expect(ids(result)).toEqual([
      "c1",
      "e2",
      "e3",
      "c2",
      "e4",
      "e5",
      "e6",
      "c3",
    ]);
    expect(result.hiddenCount).toBe(1);
  });
});
