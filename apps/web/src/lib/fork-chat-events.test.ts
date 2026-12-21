import { describe, expect, it } from "vite-plus/test";
import { z } from "zod/v4";
import {
  forkChatEventFormShape,
  forkChatEventItems,
  forkChatEventKeys,
  toForkChatEvents,
} from "./fork-chat-events";

describe("fork chat events", () => {
  it("fills defaults and keeps saved toggles", () => {
    const defaults = toForkChatEvents(undefined);
    expect(Object.keys(defaults)).toEqual([...forkChatEventKeys]);
    expect(Object.values(defaults).every((value) => value === false)).toBe(
      true,
    );

    const saved = Object.fromEntries(
      forkChatEventKeys.map((key) => [key, true]),
    );
    expect(toForkChatEvents(saved)).toEqual(saved);
  });

  it("labels every toggle per integration", () => {
    for (const integration of ["chat", "genericWebhook"] as const) {
      const items = forkChatEventItems(integration);
      expect(items.map((item) => item.id)).toEqual([...forkChatEventKeys]);
      expect(items.every((item) => item.labelKey.startsWith("settings:"))).toBe(
        true,
      );
    }
  });

  it("validates every toggle in forms", () => {
    const schema = z.object(forkChatEventFormShape);
    expect(schema.safeParse(toForkChatEvents(undefined)).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
  });
});
