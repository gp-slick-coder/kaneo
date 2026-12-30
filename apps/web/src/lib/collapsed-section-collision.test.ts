import type { CollisionDetection } from "@dnd-kit/core";
import { describe, expect, it } from "vite-plus/test";
import { collapsedSectionCollision } from "./collapsed-section-collision";

type Args = Parameters<CollisionDetection>[0];

const rect = (top: number, height: number) => ({
  top,
  height,
  bottom: top + height,
  left: 0,
  right: 800,
  width: 800,
});

// An open section, header and row, between two collapsed headers.
const rects = new Map([
  ["above", rect(0, 40)],
  ["header", rect(40, 40)],
  ["row", rect(80, 40)],
  ["below", rect(120, 40)],
]);

const data = new Map<string, object>([
  ["above", { collapsed: true }],
  ["header", { headerOf: "open", tasks: [{ id: "row" }, { id: "second" }] }],
  ["row", {}],
  ["below", { collapsed: true }],
]);

function overAt(y: number | null, activeId = "elsewhere") {
  const args = {
    active: { id: activeId },
    collisionRect: {
      top: (y ?? 0) - 20,
      bottom: (y ?? 0) + 20,
      left: 300,
      right: 500,
      width: 200,
      height: 40,
    },
    droppableRects: rects,
    droppableContainers: [...rects.keys()].map((id) => ({
      id,
      data: { current: data.get(id) },
    })),
    pointerCoordinates: y === null ? null : { x: 400, y },
  } as unknown as Args;
  return collapsedSectionCollision(args)[0]?.id;
}

describe("collapsedSectionCollision", () => {
  it("targets the collapsed section under the pointer", () => {
    expect(overAt(20)).toBe("above");
    expect(overAt(140)).toBe("below");
  });

  it("ignores collapsed sections the pointer is not on", () => {
    // Between the headers and rows, closer to "above" than to the row.
    expect(overAt(400)).toBe("row");
  });

  it("leaves collapsed sections out without a pointer", () => {
    expect(overAt(null)).toBe("row");
  });

  it("targets the open section whose header is under the pointer", () => {
    expect(overAt(60, "elsewhere")).toBe("open");
  });

  it("keeps a task at the top on its own section's header", () => {
    expect(overAt(60, "second")).toBe("row");
  });
});
