import { createMiddleware } from "hono/factory";
import type { ApiEnvironment } from "../../api-environment";
import { authenticatedApiMiddleware } from "../../utils/authenticated-api-middleware";
import { isAppAccessToken } from "./tokens";

// The asset route comes before the shared authentication, so public assets
// need no sign-in. App tokens go through it here all the same: it limits the
// whole request to their grant.
export const authenticateAppAssetRequest = createMiddleware<ApiEnvironment>(
  async (c, next) => {
    const token = c.req
      .header("Authorization")
      ?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token || !isAppAccessToken(token)) return next();
    return authenticatedApiMiddleware(c, next);
  },
);
