import { describe, expect, it } from "vite-plus/test";
import { APP_RATE_LIMIT, appRateLimitState } from "./rate-limit";

describe("appRateLimitState", () => {
  const windowStart = new Date("2026-12-22T10:00:00Z");

  it("counts down the remaining requests in the window", () => {
    expect(appRateLimitState(windowStart, 1)).toEqual({
      limited: false,
      rateLimit: {
        limit: APP_RATE_LIMIT.maxRequests,
        remaining: APP_RATE_LIMIT.maxRequests - 1,
        resetAt: new Date("2026-12-22T10:01:00Z"),
      },
    });
  });

  it("allows the last request of the budget and limits the next", () => {
    expect(
      appRateLimitState(windowStart, APP_RATE_LIMIT.maxRequests),
    ).toMatchObject({
      limited: false,
      rateLimit: { remaining: 0 },
    });
    expect(
      appRateLimitState(windowStart, APP_RATE_LIMIT.maxRequests + 1),
    ).toMatchObject({ limited: true, rateLimit: { remaining: 0 } });
  });
});
