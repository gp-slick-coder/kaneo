import type {
  IntegrationPlugin,
  PluginContext,
  TaskCustomFieldChangedEvent,
} from "../types";
import {
  type GenericWebhookConfig,
  normalizeGenericWebhookConfig,
} from "./config";
import { sendEvent } from "./events";

// Generic webhook handlers for the events this fork adds; spread into
// `genericWebhookPlugin` so upstream's events.ts stays untouched.
export async function handleTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
  context: PluginContext,
): Promise<void> {
  const config = normalizeGenericWebhookConfig(
    context.config as GenericWebhookConfig,
  );
  if (!config.events?.taskCustomFieldChanged) return;

  await sendEvent(
    config,
    "task.custom_field_changed",
    event.taskId,
    event.projectId,
    event.userId,
    {
      title: event.title,
      fieldId: event.fieldId,
      fieldName: event.fieldName,
      fieldType: event.fieldType,
      oldValue: event.oldValue,
      newValue: event.newValue,
    },
  );
}

export const forkGenericWebhookHandlers = {
  onTaskCustomFieldChanged: handleTaskCustomFieldChanged,
} satisfies Partial<IntegrationPlugin>;
