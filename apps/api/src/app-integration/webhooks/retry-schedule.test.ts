import { expect, it } from "vite-plus/test";
import {
  isRetryable,
  MAX_APP_WEBHOOK_ATTEMPTS,
  retryDelaySeconds,
} from "./retry-schedule";

it("backs off and stops after the last attempt", () => {
  expect(retryDelaySeconds(1)).toBe(10);
  expect(retryDelaySeconds(2)).toBe(60);
  expect(retryDelaySeconds(MAX_APP_WEBHOOK_ATTEMPTS - 1)).toBe(12 * 60 * 60);
  expect(retryDelaySeconds(MAX_APP_WEBHOOK_ATTEMPTS)).toBeNull();
});

it("retries only transient failures", () => {
  expect(isRetryable("timeout", null)).toBe(true);
  expect(isRetryable("network", null)).toBe(true);
  expect(isRetryable("http", 503)).toBe(true);
  expect(isRetryable("http", 429)).toBe(true);
  expect(isRetryable("http", 404)).toBe(false);
  expect(isRetryable("destination", null)).toBe(false);
});
