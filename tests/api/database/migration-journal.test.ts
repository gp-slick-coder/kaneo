import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";

type Entry = { idx: number; when: number; tag: string };
type Snapshot = { id: string; prevId: string };

// Entries 6, 25 and 26 shipped with a `when` that is too early. Changing them
// now would affect existing installations, so the order is checked from here on.
const FIRST_ORDERED_INDEX = 27;

const drizzleDir = path.resolve(
  import.meta.dirname,
  "../../../apps/api/drizzle",
);

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(drizzleDir, "meta", file), "utf8"));
}

const { entries } = readJson<{ entries: Entry[] }>("_journal.json");

describe("migration journal", () => {
  it("gives every new migration a later `when` than all migrations before it", () => {
    // Drizzle only runs migrations newer than the newest one already applied,
    // so existing installations silently skip an entry that is too early.
    const skipped = entries.filter(
      ({ when }, index) =>
        index >= FIRST_ORDERED_INDEX &&
        when <= Math.max(...entries.slice(0, index).map((entry) => entry.when)),
    );
    expect(skipped.map(({ tag }) => tag)).toEqual([]);
  });

  it("numbers migrations consecutively and matches the tag prefix", () => {
    expect(entries.map(({ idx }) => idx)).toEqual(entries.map((_, i) => i));
    expect(entries.map(({ tag }) => tag.split("_")[0])).toEqual(
      entries.map((_, i) => String(i).padStart(4, "0")),
    );
  });

  it("has a SQL file for every migration", () => {
    const missing = entries.filter(
      ({ tag }) => !existsSync(path.join(drizzleDir, `${tag}.sql`)),
    );
    expect(missing.map(({ tag }) => tag)).toEqual([]);
  });

  it("chains every snapshot to the one before it", () => {
    // Some handwritten migrations have no snapshot; the chain skips them.
    const snapshots = entries
      .map(({ tag }) => `${tag.split("_")[0]}_snapshot.json`)
      .filter((file) => existsSync(path.join(drizzleDir, "meta", file)))
      .map((file) => ({ file, ...readJson<Snapshot>(file) }));
    const broken = snapshots.filter(
      ({ prevId }, index) => index > 0 && prevId !== snapshots[index - 1]?.id,
    );
    expect(broken.map(({ file }) => file)).toEqual([]);
  });
});
