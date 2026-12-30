import type { DropAnimationFunction } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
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
export function glideToDroppedRow(
  droppedElsewhere: boolean,
): DropAnimationFunction {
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
    const rect = measuringConfiguration.draggable.measure(row);
    // Dropped elsewhere but still in place: the move is waiting for an earlier
    // one or was refused. Flying back would look like the bug above.
    if (droppedElsewhere && row === active.node && rect.top === active.rect.top)
      return;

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
