import type { IntegrationPlugin } from "../types";
import { validateTelegramConfig } from "./config";
import {
  handleTaskCommentCreated,
  handleTaskCreated,
  handleTaskDescriptionChanged,
  handleTaskPriorityChanged,
  handleTaskStatusChanged,
  handleTaskTitleChanged,
} from "./events";
import { forkTelegramHandlers } from "./fork-events";

export const telegramPlugin: IntegrationPlugin = {
  type: "telegram",
  name: "Telegram",
  onTaskCreated: handleTaskCreated,
  onTaskStatusChanged: handleTaskStatusChanged,
  onTaskPriorityChanged: handleTaskPriorityChanged,
  onTaskTitleChanged: handleTaskTitleChanged,
  onTaskDescriptionChanged: handleTaskDescriptionChanged,
  onTaskCommentCreated: handleTaskCommentCreated,
  ...forkTelegramHandlers,
  validateConfig: async (config) => validateTelegramConfig(config),
};
