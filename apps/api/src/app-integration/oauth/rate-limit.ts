import { eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  type ApiKeyRateLimit,
  rateLimitHeaders,
  retryAfterSeconds,
} from "../../utils/rate-limit-headers";
import { oauthAppGrantTable } from "../schema";

// Same budget as API keys: 100 requests per minute per connection.
export const APP_RATE_LIMIT = { maxRequests: 100, windowSeconds: 60 } as const;

/**
 * Counts one request against the grant in PostgreSQL, so the limit holds
 * across API instances without Redis.
 */
export async function consumeAppRateLimit(
  grantId: string,
): Promise<{ limited: boolean; rateLimit: ApiKeyRateLimit }> {
  const windowExpired = sql`(${oauthAppGrantTable.rateLimitWindowStart} is null or ${oauthAppGrantTable.rateLimitWindowStart} <= (now() AT TIME ZONE 'utc') - make_interval(secs => ${APP_RATE_LIMIT.windowSeconds}))`;
  const [row] = await db
    .update(oauthAppGrantTable)
    .set({
      rateLimitWindowStart: sql`case when ${windowExpired} then (now() AT TIME ZONE 'utc') else ${oauthAppGrantTable.rateLimitWindowStart} end`,
      rateLimitCount: sql`case when ${windowExpired} then 1 else ${oauthAppGrantTable.rateLimitCount} + 1 end`,
    })
    .where(eq(oauthAppGrantTable.id, grantId))
    .returning({
      windowStart: oauthAppGrantTable.rateLimitWindowStart,
      count: oauthAppGrantTable.rateLimitCount,
    });
  return appRateLimitState(row?.windowStart ?? new Date(), row?.count ?? 1);
}

/** `count` includes the current request. */
export function appRateLimitState(windowStart: Date, count: number) {
  return {
    limited: count > APP_RATE_LIMIT.maxRequests,
    rateLimit: {
      limit: APP_RATE_LIMIT.maxRequests,
      remaining: Math.max(0, APP_RATE_LIMIT.maxRequests - count),
      resetAt: new Date(
        windowStart.getTime() + APP_RATE_LIMIT.windowSeconds * 1000,
      ),
    },
  };
}

export function appRateLimitRejection(
  rateLimit: ApiKeyRateLimit,
  now = new Date(),
) {
  const message = "Rate limit exceeded";
  return new HTTPException(429, {
    message,
    res: new Response(message, {
      status: 429,
      headers: {
        "Retry-After": retryAfterSeconds(rateLimit.resetAt, now),
        ...rateLimitHeaders({ ...rateLimit, remaining: 0 }),
      },
    }),
  });
}
