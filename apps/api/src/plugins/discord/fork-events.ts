import { describeCustomFieldChange } from "../chat/custom-field-change-text";
import type {
  IntegrationPlugin,
  PluginContext,
  TaskCustomFieldChangedEvent,
} from "../types";
import { runDiscordHandler } from "./events";

// Discord handlers for the events this fork adds; spread into
// `discordPlugin` so upstream's events.ts stays untouched.
export async function handleTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
  context: PluginContext,
): Promise<void> {
  const change = describeCustomFieldChange(event);
  await runDiscordHandler(context, event, "taskCustomFieldChanged", () => ({
    title: "Task custom field changed",
    body: `**${change.field}** changed from **${change.from}** to **${change.to}**.`,
  }));
}

export const forkDiscordHandlers = {
  onTaskCustomFieldChanged: handleTaskCustomFieldChanged,
} satisfies Partial<IntegrationPlugin>;
