import type { DropAnimationFunctionArguments } from "@dnd-kit/core";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import { glideToDroppedRow } from "./glide-to-dropped-row";

const animate = vi.fn(() => ({ finished: Promise.resolve() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) =>
    setTimeout(callback),
  );
});

const rowAt = (top: number) => {
  const row = document.body.appendChild(document.createElement("div"));
  row.dataset.top = String(top);
  return row;
};

// The row under the task's id is looked up only after the list has redrawn.
function drop(released: HTMLElement, redrawn: () => HTMLElement | undefined) {
  return {
    active: { id: "a", node: released, rect: { top: 100, left: 0 } },
    draggableNodes: {
      get: () => ({ node: { current: redrawn() } }),
    },
    dragOverlay: { node: { animate }, rect: { top: 290, left: 40 } },
    measuringConfiguration: {
      draggable: {
        measure: (row: HTMLElement) => ({
          top: Number(row.dataset.top),
          left: 0,
        }),
      },
    },
    transform: { x: 40, y: 190, scaleX: 1, scaleY: 1 },
  } as unknown as DropAnimationFunctionArguments;
}

it("flies to the place the row has after the list redraws", async () => {
  const released = rowAt(100);
  let shown = released;
  const done = glideToDroppedRow("leaves")(drop(released, () => shown));
  shown = rowAt(300);
  await done;

  expect(animate).toHaveBeenCalledWith(
    [
      { transform: "translate3d(40px, 190px, 0) scaleX(1) scaleY(1)" },
      { transform: "translate3d(0px, 200px, 0) scaleX(1) scaleY(1)" },
    ],
    expect.anything(),
  );
  expect(shown.style.opacity).toBe("");
});

it("does not fly back while a reorder is still pending", async () => {
  const released = rowAt(100);
  await glideToDroppedRow("reorders")(drop(released, () => released));
  expect(animate).not.toHaveBeenCalled();
});

it("ignores the released row of a task that left its section", async () => {
  const released = rowAt(100);
  const done = glideToDroppedRow("leaves")(drop(released, () => released));
  // Fading out, it can be drawn somewhere else than it was released.
  released.dataset.top = "700";
  await done;
  expect(animate).not.toHaveBeenCalled();
});

it("returns to the row when the drag ends where it began", async () => {
  const released = rowAt(100);
  await glideToDroppedRow("stays")(drop(released, () => released));
  expect(animate).toHaveBeenCalledOnce();
});

it("skips the animation when the destination shows no row", async () => {
  await glideToDroppedRow("leaves")(drop(rowAt(100), () => undefined));
  expect(animate).not.toHaveBeenCalled();
});
