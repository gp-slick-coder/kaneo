import type { IntegrationPlugin, TaskCustomFieldChangedEvent } from "../types";
import { taskWebhook } from "./events";

// Generic webhook handlers for the events this fork adds; spread into
// `genericWebhookPlugin` so upstream's events.ts stays untouched.
export const forkGenericWebhookHandlers = {
  onTaskCustomFieldChanged: taskWebhook<TaskCustomFieldChangedEvent>(
    "taskCustomFieldChanged",
    "task.custom_field_changed",
    (event) => ({
      title: event.title,
      fieldId: event.fieldId,
      fieldName: event.fieldName,
      fieldType: event.fieldType,
      oldValue: event.oldValue,
      newValue: event.newValue,
    }),
  ),
} satisfies Partial<IntegrationPlugin>;
