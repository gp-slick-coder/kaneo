import * as Sentry from "@sentry/node";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ApiError } from "../../errors/api-error";
import { decideAppRoute } from "./route-policy";
import { verifyAppAccessToken } from "./verify-access-token";

/** Authenticates a `kaneo_at_` bearer token and checks the route against its grant. */
export async function authenticateAppToken(
  c: Context,
  token: string,
): Promise<void> {
  const grant = await verifyAppAccessToken(token);
  if (!grant) throw new HTTPException(401, { message: "Unauthorized" });

  const decision = decideAppRoute(
    grant,
    c.req.method,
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

  c.set("userId", grant.userId);
  c.set("userEmail", "");
  c.set("user", null);
  c.set("session", null);
  c.set("appGrant", grant);
  Sentry.setUser({ id: grant.userId });
}
