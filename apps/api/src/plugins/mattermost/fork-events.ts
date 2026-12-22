import { describeCustomFieldChange } from "../chat/custom-field-change-text";
import type {
  IntegrationPlugin,
  PluginContext,
  TaskCustomFieldChangedEvent,
} from "../types";
import { type MattermostConfig, normalizeMattermostConfig } from "./config";
import { getMattermostEventData, sendMattermostMessage } from "./events";

// Mattermost handlers for the events this fork adds; spread into
// `mattermostPlugin` so upstream's events.ts stays untouched.
export async function handleTaskCustomFieldChanged(
  event: TaskCustomFieldChangedEvent,
  context: PluginContext,
): Promise<void> {
  const config = normalizeMattermostConfig(context.config as MattermostConfig);
  if (!config.events?.taskCustomFieldChanged) return;

  const data = await getMattermostEventData(
    event.taskId,
    event.projectId,
    event.userId,
  );
  if (!data) return;

  const change = describeCustomFieldChange(event);
  await sendMattermostMessage(
    config,
    "Task custom field changed",
    `${change.field} changed from ${change.from} to ${change.to}.`,
    data,
  );
}

export const forkMattermostHandlers = {
  onTaskCustomFieldChanged: handleTaskCustomFieldChanged,
} satisfies Partial<IntegrationPlugin>;
