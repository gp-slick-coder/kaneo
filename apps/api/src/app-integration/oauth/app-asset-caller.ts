import type { Context } from "hono";
import { appGrantPermissions } from "./scope-permissions";

/** Who an app token acts as, once authenticate-app-asset-request.ts took it. */
export function appAssetCaller(c: Context) {
  if (!c.get("appGrant")) return null;
  return {
    userId: c.get("userId") as string,
    apiKeyPermissions: appGrantPermissions(c),
  };
}
