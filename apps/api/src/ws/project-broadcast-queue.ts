import { randomUUID } from "node:crypto";
import { trackEventWork } from "../events/pending";
import type {
  BroadcastAdapter,
  BroadcastMessage,
  ProjectBroadcastMessage,
} from "./broadcast-adapter";
import { keepRefreshHints } from "./keep-refresh-hints";

type QueuedMessage = {
  message: ProjectBroadcastMessage;
  excludeInitiatorId?: string;
};

/**
 * Batching queues and timers local per-instance.
 * They accumulate messages before flushing to the broadcast adapter.
 */
export function createProjectBroadcastQueue(
  getAdapter: () => BroadcastAdapter | null,
) {
  const queues = new Map<string, Map<string, QueuedMessage>>();
  const timeouts = new Map<string, ReturnType<typeof setTimeout>>();

  function enqueue(
    projectId: string,
    message: ProjectBroadcastMessage,
    excludeInitiatorId?: string,
  ) {
    if (!queues.has(projectId)) {
      queues.set(projectId, new Map());
    }

    const messageKey = `${message.type === "TASKS_REORDERED" ? `${message.type}:${randomUUID()}` : message.type}:${message.taskId ?? ""}:${message.sourceTaskId ?? ""}:${message.targetTaskId ?? ""}:${message.parentIndicatorOnly ? "parent-indicator" : ""}`;
    const previous = queues.get(projectId)?.get(messageKey);
    queues.get(projectId)?.set(messageKey, {
      message: keepRefreshHints(previous?.message, message),
      excludeInitiatorId,
    });

    if (timeouts.has(projectId)) {
      return;
    }

    const timeout = setTimeout(() => {
      timeouts.delete(projectId);
      const queue = queues.get(projectId);
      queues.delete(projectId);

      const adapter = getAdapter();
      if (!queue || !adapter) return;

      // Only this captured flush may share its authorization snapshot.
      const authorizationBatch = randomUUID();
      // Publish each queued message through the adapter
      for (const { message: msg, excludeInitiatorId: exId } of queue.values()) {
        void trackEventWork(
          adapter.publish({
            projectId,
            message: msg,
            excludeInitiatorId: exId,
            authorizationBatch,
          }),
        ).catch((err) => {
          console.error(
            `Failed to publish broadcast for project ${projectId}:`,
            err,
          );
        });
      }
    }, 100);

    timeouts.set(projectId, timeout);
  }

  /** Drops a project's unsent messages, e.g. after its sockets closed. */
  function discard(projectId: string) {
    const timeout = timeouts.get(projectId);
    if (timeout) clearTimeout(timeout);
    timeouts.delete(projectId);
    queues.delete(projectId);
  }

  /** Stops every timer and returns the messages that had not flushed yet. */
  function takePending(): BroadcastMessage[] {
    const pending = [...queues.entries()];
    for (const timeout of timeouts.values()) {
      clearTimeout(timeout);
    }
    timeouts.clear();
    queues.clear();

    return pending.flatMap(([projectId, queue]) => {
      // Match the timed flush. Independent access checks can finish out of
      // order and deliver an older reorder after a newer one.
      const authorizationBatch = randomUUID();
      return [...queue.values()].map(({ message, excludeInitiatorId }) => ({
        projectId,
        message,
        excludeInitiatorId,
        authorizationBatch,
      }));
    });
  }

  return { enqueue, discard, takePending };
}
