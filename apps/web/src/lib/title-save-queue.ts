import { createDescriptionSaveQueue } from "./description-save-queue";

/**
 * The save queue for task titles. A failed title can be fixed only while an
 * editor shows it. One that no editor shows stops sign-out once, and is dropped
 * if it fails again, so that it cannot keep the user signed in for good.
 */
export function createTitleSaveQueue() {
  const queue = createDescriptionSaveQueue(0);
  const scheduled = new Set<string>();
  const reported = new Set<string>();
  const editors = new Map<string, number>();

  return {
    ...queue,
    schedule(...args: Parameters<typeof queue.schedule>) {
      scheduled.add(args[0]);
      reported.delete(args[0]);
      queue.schedule(...args);
    },
    /** Called by an editor of the task; the result is called when it closes. */
    show(id: string) {
      editors.set(id, (editors.get(id) ?? 0) + 1);
      return () => {
        const count = (editors.get(id) ?? 1) - 1;
        if (count) editors.set(id, count);
        else editors.delete(id);
      };
    },
    async drain(ownerId: string) {
      while (!(await queue.drain(ownerId))) {
        const failed = [...scheduled].filter(
          (id) => queue.get(id, ownerId)?.state === "failed",
        );
        const blocks = failed.some(
          (id) => editors.has(id) || !reported.has(id),
        );
        for (const id of failed) reported.add(id);
        if (blocks) return false;
        for (const id of failed) queue.discard(id);
      }
      return true;
    },
  };
}
