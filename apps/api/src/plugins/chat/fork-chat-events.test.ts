import * as v from "valibot";
import { describe, expect, it } from "vite-plus/test";
import { genericWebhookConfigSchema } from "../generic-webhook/config";
import { normalizeSlackConfig, slackConfigSchema } from "../slack/config";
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
    const parsed = v.parse(slackConfigSchema, {
      webhookUrl: "https://hooks.slack.com/services/T000/B000/XXXX",
      events,
    });
    expect(parsed.events).toEqual(events);

    const webhook = v.parse(genericWebhookConfigSchema, {
      webhookUrl: "https://example.com/hook",
      events,
    });
    expect(webhook.events).toMatchObject(events);
  });

  it("fills in fork defaults for configs saved without them", () => {
    const slack = normalizeSlackConfig({
      webhookUrl: "https://hooks.slack.com/services/T000/B000/XXXX",
      events: { taskCreated: false },
    });
    expect(slack.events).toMatchObject(defaultForkChatEvents);

    const telegram = normalizeTelegramConfig({
      botToken: "12345678:abcdefghijklmnopqrstuvwxyz012345678",
      chatId: "1",
    });
    expect(telegram.events).toMatchObject(defaultForkChatEvents);
  });
});
