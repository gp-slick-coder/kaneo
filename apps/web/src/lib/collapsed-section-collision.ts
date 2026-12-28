import {
  closestCorners,
  type CollisionDetection,
  pointerWithin,
} from "@dnd-kit/core";

/**
 * A collapsed section is only its header. It takes a drop while the pointer is
 * on it, and otherwise stays out of the way, so that it cannot win over the
 * open section next to it. Such a droppable sets `collapsed` in its data.
 */
export const collapsedSectionCollision: CollisionDetection = (args) => {
  const collapsed = args.droppableContainers.filter(
    (container) => container.data.current?.collapsed,
  );
  const hit = pointerWithin({ ...args, droppableContainers: collapsed });
  if (hit.length) return hit;

  return closestCorners({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (container) => !container.data.current?.collapsed,
    ),
  });
};
