import { describe, expect, it, vi } from "vite-plus/test";
import { discordPlugin } from "./discord";
import { forkDiscordHandlers } from "./discord/fork-events";
import { genericWebhookPlugin } from "./generic-webhook";
import { forkGenericWebhookHandlers } from "./generic-webhook/fork-events";
import { mattermostPlugin } from "./mattermost";
import { forkMattermostHandlers } from "./mattermost/fork-events";
import { slackPlugin } from "./slack";
import { forkSlackHandlers } from "./slack/fork-events";
import { telegramPlugin } from "./telegram";
import { forkTelegramHandlers } from "./telegram/fork-events";

vi.mock("../database", () => ({ default: {} }));

// Guards the one-line spreads in upstream's plugin index files: an upstream
// merge that drops one would silently stop the fork's notifications.
describe("fork integration handlers", () => {
  it.each([
    ["slack", slackPlugin, forkSlackHandlers],
    ["discord", discordPlugin, forkDiscordHandlers],
    ["mattermost", mattermostPlugin, forkMattermostHandlers],
    ["telegram", telegramPlugin, forkTelegramHandlers],
    ["generic-webhook", genericWebhookPlugin, forkGenericWebhookHandlers],
  ])("registers the fork handlers on %s", (_name, plugin, handlers) => {
    expect(plugin).toMatchObject(handlers);
  });
});
