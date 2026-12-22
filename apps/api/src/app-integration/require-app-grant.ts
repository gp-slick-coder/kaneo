import type { Context } from "hono";
import { ApiError } from "../errors/api-error";
import type { AppGrant } from "./oauth/app-grant";

export function requireAppGrant(c: Context): AppGrant {
  const grant = c.get("appGrant") as AppGrant | undefined;
  if (!grant)
    throw new ApiError(403, {
      message: "Only OAuth app tokens can use this endpoint",
      code: "APP_TOKEN_REQUIRED",
    });
  return grant;
}
