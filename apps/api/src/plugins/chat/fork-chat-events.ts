import * as v from "valibot";

// Notification toggles this fork adds on top of upstream's chat (Slack,
// Discord, Mattermost, Telegram) and generic webhook events. The upstream
// key lists, config schemas, defaults and API schemas spread these in, so a
// new toggle only changes this file instead of every integration.
export const forkChatEventKeys = ["taskCustomFieldChanged"] as const;

export type ForkChatEventKey = (typeof forkChatEventKeys)[number];

export const defaultForkChatEvents: Record<ForkChatEventKey, boolean> = {
  taskCustomFieldChanged: false,
};

const optionalToggle = () => v.optional(v.boolean());

export const forkChatEventConfigEntries = Object.fromEntries(
  forkChatEventKeys.map((key) => [key, optionalToggle()]),
) as Record<ForkChatEventKey, ReturnType<typeof optionalToggle>>;
