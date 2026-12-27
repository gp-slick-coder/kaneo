import * as v from "valibot";
import {
  defaultForkChatEvents,
  forkChatEventConfigEntries,
} from "../chat/fork-chat-events";

export const notificationEvents = v.object({
  taskCreated: v.optional(v.boolean()),
  taskStatusChanged: v.optional(v.boolean()),
  taskPriorityChanged: v.optional(v.boolean()),
  taskTitleChanged: v.optional(v.boolean()),
  taskDescriptionChanged: v.optional(v.boolean()),
  taskCommentCreated: v.optional(v.boolean()),
  ...forkChatEventConfigEntries,
});

export const defaultNotificationEvents: Record<
  keyof v.InferOutput<typeof notificationEvents>,
  boolean
> = {
  taskCreated: true,
  taskStatusChanged: true,
  taskPriorityChanged: false,
  taskTitleChanged: false,
  taskDescriptionChanged: false,
  taskCommentCreated: true,
  ...defaultForkChatEvents,
};
