type SaveQueue = { hasUnsaved: () => boolean; clear: () => void };

const queues = new Set<SaveQueue>();

/**
 * Save queues that live in an editor's module and go on after it closes. The
 * auth provider guards and clears them without having to import the editor.
 */
export const detachedSaveQueues = {
  add(queue: SaveQueue) {
    queues.add(queue);
  },
  hasUnsaved() {
    return [...queues].some((queue) => queue.hasUnsaved());
  },
  clear() {
    for (const queue of queues) queue.clear();
  },
};
