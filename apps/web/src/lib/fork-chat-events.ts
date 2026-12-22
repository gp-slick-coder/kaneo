import type { client } from "@kaneo/libs";
import type { InferResponseType } from "hono";
import { z } from "zod/v4";

type ApiChatEventKey = keyof NonNullable<
  InferResponseType<
    (typeof client)["slack-integration"]["project"][":projectId"]["$get"],
    200
  >
>["events"];

// Notification toggles this fork adds on top of upstream's chat and generic
// webhook events, mirroring the API's fork event list. Upstream event types,
// form schemas, defaults and fetchers spread these in, so a new toggle only
// changes this file (plus its i18n labels).
export const forkChatEventKeys = [
  "taskCustomFieldChanged",
] as const satisfies readonly ApiChatEventKey[];

export type ForkChatEventKey = (typeof forkChatEventKeys)[number];

export type ForkChatEvents = Record<ForkChatEventKey, boolean>;

const defaultForkChatEvents: ForkChatEvents = {
  taskCustomFieldChanged: false,
};

const forkChatEventLabelKeys: Record<
  ForkChatEventKey,
  { chat: string; genericWebhook: string }
> = {
  taskCustomFieldChanged: {
    chat: "settings:chatIntegrations.events.taskCustomFieldChanged",
    genericWebhook:
      "settings:genericWebhookIntegration.events.taskCustomFieldChanged",
  },
};

export function toForkChatEvents(
  events?: Partial<ForkChatEvents> | null,
): ForkChatEvents {
  return Object.fromEntries(
    forkChatEventKeys.map((key) => [
      key,
      events?.[key] ?? defaultForkChatEvents[key],
    ]),
  ) as ForkChatEvents;
}

export function forkChatEventItems(
  integration: "chat" | "genericWebhook",
): { id: ForkChatEventKey; labelKey: string }[] {
  return forkChatEventKeys.map((id) => ({
    id,
    labelKey: forkChatEventLabelKeys[id][integration],
  }));
}

export const forkChatEventFormShape = Object.fromEntries(
  forkChatEventKeys.map((key) => [key, z.boolean()]),
) as Record<ForkChatEventKey, z.ZodBoolean>;
