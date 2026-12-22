import { subscribeAppWebhookEvents } from "../app-integration/webhooks/subscribe-events";
import { subscribeToEvent } from "../events";
import { createContext, getActiveIntegrations, getPlugin } from "./registry";
import type { TaskCustomFieldChangedEvent } from "./types";

// Event subscriptions and broadcasts for the integration events this fork
// adds. Called once from upstream's `initializeEventSubscriptions`, so
// registry.ts only needs a single call.
export function initializeForkEventSubscriptions(): void {
  subscribeAppWebhookEvents();

  subscribeToEvent<TaskCustomFieldChangedEvent>(
    "task.custom_field_changed",
    async (data) => {
      await broadcastTaskCustomFieldChanged({
        taskId: data.taskId,
        projectId: data.projectId,
        userId: data.userId,
        title: data.title,
        fieldId: data.fieldId,
        fieldName: data.fieldName,
        fieldType: data.fieldType,
        oldValue: data.oldValue,
        newValue: data.newValue,
      });
    },
  );
}

export async function broadcastTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
): Promise<void> {
  const integrations = await getActiveIntegrations(event.projectId);

  for (const integration of integrations) {
    const plugin = getPlugin(integration.type);
    if (!plugin?.onTaskCustomFieldChanged) continue;

    const context = createContext(integration);

    try {
      await plugin.onTaskCustomFieldChanged(event, context);
    } catch (error) {
      console.error(
        `Plugin ${plugin.type} error on task.custom_field_changed:`,
        error,
      );
    }
  }
}
