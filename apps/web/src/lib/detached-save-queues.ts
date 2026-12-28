type SaveQueue = {
  hasUnsaved: () => boolean;
  clear: () => void;
  pause: (ownerId: string) => () => void;
  drain: (ownerId: string) => Promise<boolean>;
};

const queues = new Set<SaveQueue>();

/**
 * Save queues that live in an editor's module and go on after it closes. The
 * auth provider and sign-out guard, save and clear them without having to
 * import the editor.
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
  /** Holds back new saves; the result lets them through again. */
  pause(ownerId: string) {
    const resumes = [...queues].map((queue) => queue.pause(ownerId));
    return () => {
      for (const resume of resumes) resume();
    };
  },
  /** Saves what is waiting. False if something could not be saved. */
  async drain(ownerId: string) {
    for (const queue of queues) if (!(await queue.drain(ownerId))) return false;
    return true;
  },
};
