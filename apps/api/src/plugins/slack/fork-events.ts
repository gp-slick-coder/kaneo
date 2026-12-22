import { describeCustomFieldChange } from "../chat/custom-field-change-text";
import type {
  IntegrationPlugin,
  PluginContext,
  TaskCustomFieldChangedEvent,
} from "../types";
import { normalizeSlackConfig, type SlackConfig } from "./config";
import { getSlackEventData, sendSlackMessage } from "./events";

// Slack handlers for the events this fork adds; spread into `slackPlugin`
// so upstream's events.ts stays untouched.
export async function handleTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
  context: PluginContext,
): Promise<void> {
  const config = normalizeSlackConfig(context.config as SlackConfig);
  if (!config.events?.taskCustomFieldChanged) return;

  const data = await getSlackEventData(
    event.taskId,
    event.projectId,
    event.userId,
  );
  if (!data) return;

  const change = describeCustomFieldChange(event);
  await sendSlackMessage(
    config,
    "Task custom field changed",
    `*${change.field}* changed from *${change.from}* to *${change.to}*.`,
    data,
  );
}

export const forkSlackHandlers = {
  onTaskCustomFieldChanged: handleTaskCustomFieldChanged,
} satisfies Partial<IntegrationPlugin>;
