import * as Sentry from "@sentry/node";
import type { Context } from "hono";
import { matchedRoutes } from "hono/route";
import { HTTPException } from "hono/http-exception";
import { ApiError } from "../../errors/api-error";
import { rateLimitHeaders } from "../../utils/rate-limit-headers";
import { appRateLimitRejection, consumeAppRateLimit } from "./rate-limit";
import { decideAppRoute, openApiTemplate } from "./route-policy";
import { verifyAppAccessToken } from "./verify-access-token";

/**
 * Authenticates a `kaneo_at_` bearer token, checks the route against its
 * grant and counts the request against the connection's rate limit.
 */
export async function authenticateAppToken(
  c: Context,
  token: string,
): Promise<void> {
  const grant = await verifyAppAccessToken(token);
  if (!grant) throw new HTTPException(401, { message: "Unauthorized" });

  // Hono answers HEAD with the GET route.
  const method = c.req.method === "HEAD" ? "GET" : c.req.method;
  const decision = decideAppRoute(
    grant,
    method,
    handlerTemplate(c, method),
    c.req.path.replace(/^\/api(?=\/)/, ""),
    (key) => c.req.query(key),
  );
  if (!decision.allowed) {
    if (decision.reason === "workspace")
      throw new HTTPException(404, { message: "Workspace not found" });
    throw new ApiError(403, {
      message:
        decision.reason === "scope"
          ? `This app was not granted the ${decision.scope} scope`
          : "This endpoint is not available to app tokens",
      code: decision.reason === "scope" ? "APP_SCOPE" : "APP_ROUTE",
    });
  }

  const { limited, rateLimit } = await consumeAppRateLimit(grant.grantId);
  if (limited) throw appRateLimitRejection(rateLimit);

  c.set("apiKeyHeaders", rateLimitHeaders(rateLimit));
  c.set("userId", grant.userId);
  c.set("userEmail", "");
  c.set("user", null);
  c.set("session", null);
  c.set("appGrant", grant);
  Sentry.setUser({ id: grant.userId });
}

/**
 * The OpenAPI path of the route that will answer the request: the first
 * matched route bound to a method, since middleware is registered for ALL.
 */
function handlerTemplate(c: Context, method: string): string | null {
  const route = matchedRoutes(c).find(
    (candidate) => candidate.method === method,
  );
  return route ? openApiTemplate(route.path, "/api") : null;
}
