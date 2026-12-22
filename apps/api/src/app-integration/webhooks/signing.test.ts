import { createHmac } from "node:crypto";
import { expect, it } from "vite-plus/test";
import { appWebhookSecret, signAppWebhook } from "./signing";

it("signs the timestamp and body together", () => {
  const signature = signAppWebhook("whsec_x", 1700000000, '{"a":1}');
  const expected = createHmac("sha256", "whsec_x")
    .update('1700000000.{"a":1}')
    .digest("hex");
  expect(signature).toBe(`t=1700000000,v1=${expected}`);
});

it("derives a stable secret per subscription and salt", () => {
  process.env.AUTH_SECRET ??= "x".repeat(32);
  const secret = appWebhookSecret("sub-1", "salt");
  expect(secret).toMatch(/^whsec_/);
  expect(appWebhookSecret("sub-1", "salt")).toBe(secret);
  expect(appWebhookSecret("sub-2", "salt")).not.toBe(secret);
  expect(appWebhookSecret("sub-1", "other")).not.toBe(secret);
});
