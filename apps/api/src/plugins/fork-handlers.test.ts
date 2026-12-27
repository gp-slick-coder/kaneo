import { describe, expect, it, vi } from "vite-plus/test";
import { discordPlugin } from "./discord";
import { genericWebhookPlugin } from "./generic-webhook";
import { mattermostPlugin } from "./mattermost";
import { slackPlugin } from "./slack";
import { telegramPlugin } from "./telegram";

vi.mock("../database", () => ({ default: {} }));

// Guards the fork's additions to upstream's shared notification handlers and
// the generic webhook: an upstream merge that drops one would silently stop
// custom field notifications.
describe("fork integration handlers", () => {
  it.each([
    ["slack", slackPlugin],
    ["discord", discordPlugin],
    ["mattermost", mattermostPlugin],
    ["telegram", telegramPlugin],
    ["generic-webhook", genericWebhookPlugin],
  ])("handles custom field changes on %s", (_name, plugin) => {
    expect(plugin).toMatchObject({
      onTaskCustomFieldChanged: expect.any(Function),
    });
  });
});
