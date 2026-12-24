import { expect, it } from "vite-plus/test";
import { onlyNewItems } from "./only-new-items";

it("skips entries that moved to the next page", async () => {
  const pages = [
    [5, 4],
    [4, 3],
  ];
  const load = onlyNewItems(
    async (page) => pages[page - 1] ?? [],
    (item) => item,
  );
  expect([await load(1), await load(2), await load(3)]).toEqual([
    [5, 4],
    [3],
    [],
  ]);
});

it("returns an empty page when the server repeats one", async () => {
  const load = onlyNewItems(
    async () => [1, 2],
    (item) => item,
  );
  expect([await load(1), await load(2)]).toEqual([[1, 2], []]);
});
