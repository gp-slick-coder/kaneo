import {
  closestCorners,
  type CollisionDetection,
  type DroppableContainer,
  pointerWithin,
} from "@dnd-kit/core";

/** The data of an open section's header; see `useSectionHeaderDroppable`. */
export type SectionHeaderData = {
  headerOf: string;
  tasks: { id: string }[];
};

function isHeader(container: DroppableContainer) {
  return Boolean(
    container.data.current?.collapsed || container.data.current?.headerOf,
  );
}

/**
 * A section's header stands for the section, open or closed. A collapsed
 * section is only its header, and its droppable sets `collapsed` in its data.
 * An open section's droppable is its body, with a second one on its header.
 * A header takes a drop while the pointer is on it, and otherwise stays out of
 * the way, so that it cannot win over the open section next to it.
 */
export const collapsedSectionCollision: CollisionDetection = (args) => {
  const hits = pointerWithin({
    ...args,
    droppableContainers: args.droppableContainers.filter(isHeader),
  });
  const [hit] = hits;
  if (hit) {
    const header = hit.data?.droppableContainer.data.current as
      | Partial<SectionHeaderData>
      | undefined;
    if (!header?.headerOf) return hits;
    // A task released on its own section's header was dragged to the top, so
    // it goes there instead of being appended.
    const isOwn = header.tasks?.some((task) => task.id === args.active.id);
    return [{ id: isOwn ? header.tasks![0].id : header.headerOf }];
  }

  return closestCorners({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (container) => !isHeader(container),
    ),
  });
};
