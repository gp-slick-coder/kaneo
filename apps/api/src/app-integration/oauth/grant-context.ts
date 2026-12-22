import { AsyncLocalStorage } from "node:async_hooks";
import { HTTPException } from "hono/http-exception";
import type { AppGrant } from "./app-grant";

// Workspace checks deep in the request (validateWorkspaceAccess) have no Hono
// context, so the grant of an app token travels with the request here.
const appGrantContext = new AsyncLocalStorage<AppGrant>();

export function runWithAppGrant<T>(
  grant: AppGrant | undefined,
  callback: () => T,
): T {
  return grant ? appGrantContext.run(grant, callback) : callback();
}

/** App tokens only reach the workspace they were approved for. */
export function assertAppGrantWorkspace(
  workspaceId: string,
  notFoundMessage = "Workspace not found",
): void {
  const grant = appGrantContext.getStore();
  if (grant && grant.workspaceId !== workspaceId) {
    throw new HTTPException(404, { message: notFoundMessage });
  }
}
