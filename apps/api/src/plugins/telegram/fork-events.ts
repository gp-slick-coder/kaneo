import { describeCustomFieldChange } from "../chat/custom-field-change-text";
import type {
  IntegrationPlugin,
  PluginContext,
  TaskCustomFieldChangedEvent,
} from "../types";
import { runTelegramHandler } from "./events";

// Telegram handlers for the events this fork adds; spread into
// `telegramPlugin` so upstream's events.ts stays untouched.
export async function handleTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
  context: PluginContext,
): Promise<void> {
  const change = describeCustomFieldChange(event);
  await runTelegramHandler(context, event, "taskCustomFieldChanged", () => ({
    title: "Task custom field changed",
    body: `${change.field} changed from ${change.from} to ${change.to}.`,
  }));
}

export const forkTelegramHandlers = {
  onTaskCustomFieldChanged: handleTaskCustomFieldChanged,
} satisfies Partial<IntegrationPlugin>;
