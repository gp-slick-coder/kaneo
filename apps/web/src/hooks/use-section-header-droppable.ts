import { useDroppable } from "@dnd-kit/core";
import type { SectionHeaderData } from "@/lib/collapsed-section-collision";

/**
 * Makes an open section's header a drop target for that section, whose own
 * droppable is only the body then. `collapsedSectionCollision` reports a hit
 * here as a hit inside the section.
 */
export function useSectionHeaderDroppable(
  sectionDropId: string,
  tasks: SectionHeaderData["tasks"],
) {
  const data: SectionHeaderData = { headerOf: sectionDropId, tasks };
  const { setNodeRef } = useDroppable({
    id: `section-header:${sectionDropId}`,
    data,
  });
  return setNodeRef;
}
