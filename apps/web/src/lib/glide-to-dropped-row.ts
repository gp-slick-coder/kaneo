import type { DropAnimationFunction } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { DropOutcome } from "@/lib/get-drop-outcome";
import { EASE_OUT_CSS } from "@/lib/motion";

// The query cache tells React about a move in a later task, so the row is only
// at its new place after the next painted frame.
const afterNextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/**
 * dnd-kit's default drop animation aims at where the row was at release, so a
 * moved row flies back and then jumps. This one waits for the list to redraw
 * and flies to where the row is now.
 */
export function glideToDroppedRow(outcome: DropOutcome): DropAnimationFunction {
  return async ({
    active,
    draggableNodes,
    dragOverlay,
    measuringConfiguration,
    transform,
  }) => {
    await afterNextFrame();
    // No row: it landed in a closed section or outside the rendered window.
    const row = draggableNodes.get(active.id)?.node.current;
    if (!row?.isConnected) return;
    // A task in another section gets a new row. The released one can linger
    // while it fades out, or stay while the move waits for an earlier one.
    if (outcome === "leaves" && row === active.node) return;
    const rect = measuringConfiguration.draggable.measure(row);
    // Not reordered yet, so flying back would look like the bug above.
    if (outcome === "reorders" && rect.top === active.rect.top) return;

    const end = {
      ...transform,
      x: transform.x - (dragOverlay.rect.left - rect.left),
      y: transform.y - (dragOverlay.rect.top - rect.top),
    };
    const { opacity } = row.style;
    row.style.opacity = "0";
    await dragOverlay.node.animate(
      [
        { transform: CSS.Transform.toString(transform) },
        { transform: CSS.Transform.toString(end) },
      ],
      { duration: 250, easing: EASE_OUT_CSS, fill: "forwards" },
    ).finished;
    row.style.opacity = opacity;
  };
}
