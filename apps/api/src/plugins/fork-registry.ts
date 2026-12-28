import { subscribeAppWebhookEvents } from "../app-integration/webhooks/subscribe-events";
import { subscribeToEvent } from "../events";
import { taskBroadcaster } from "./registry";
import type { TaskCustomFieldChangedEvent } from "./types";

// Event subscriptions and broadcasts for the integration events this fork
// adds. Called once from upstream's `initializeEventSubscriptions`, so
// registry.ts only needs a single call.
export function initializeForkEventSubscriptions(): void {
  subscribeAppWebhookEvents();

  // Created here rather than at module level: registry.ts imports this file.
  const broadcastTaskCustomFieldChanged =
    taskBroadcaster<TaskCustomFieldChangedEvent>(
      "task.custom_field_changed",
      (plugin) => plugin.onTaskCustomFieldChanged,
    );

  subscribeToEvent("task.custom_field_changed", (data) =>
    broadcastTaskCustomFieldChanged({
      taskId: data.taskId,
      projectId: data.projectId,
      userId: data.userId,
      title: data.title,
      fieldId: data.fieldId,
      fieldName: data.fieldName,
      fieldType: data.fieldType,
      oldValue: data.oldValue,
      newValue: data.newValue,
    }),
  );
}
