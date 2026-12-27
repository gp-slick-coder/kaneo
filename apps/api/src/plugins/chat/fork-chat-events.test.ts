import * as v from "valibot";
import { describe, expect, it } from "vite-plus/test";
import {
  type GenericWebhookConfig,
  normalizeGenericWebhookConfig,
} from "../generic-webhook/config";
import { normalizeChatWebhook } from "../notifications/chat-webhook";
import { notificationEvents } from "../notifications/settings";
import { normalizeTelegramConfig } from "../telegram/config";
import { defaultForkChatEvents, forkChatEventKeys } from "./fork-chat-events";

describe("fork chat events", () => {
  it("has a default for every key", () => {
    expect(Object.keys(defaultForkChatEvents).sort()).toEqual(
      [...forkChatEventKeys].sort(),
    );
  });

  it("keeps stored toggles when parsing an existing config", () => {
    const events = Object.fromEntries(
      forkChatEventKeys.map((key) => [key, true]),
    );
    expect(v.parse(notificationEvents, events)).toEqual(events);
  });

  it("fills in fork defaults for configs saved without them", () => {
    const chat = normalizeChatWebhook({
      webhookUrl: "https://hooks.slack.com/services/T000/B000/XXXX",
      events: { taskCreated: false },
    });
    expect(chat.events).toMatchObject(defaultForkChatEvents);

    const telegram = normalizeTelegramConfig({
      botToken: "12345678:abcdefghijklmnopqrstuvwxyz012345678",
      chatId: "1",
    });
    expect(telegram.events).toMatchObject(defaultForkChatEvents);

    const webhook = normalizeGenericWebhookConfig({
      webhookUrl: "https://example.com/hook",
    } satisfies GenericWebhookConfig);
    expect(webhook.events).toMatchObject(defaultForkChatEvents);
  });
});
