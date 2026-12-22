import { responseTimestamp, z } from "../../openapi";
import { APP_SCOPES } from "../oauth/scopes";

export const connectionIdParam = z.object({
  id: z.string().min(1).max(128),
});

export const workspaceConnectionParam = connectionIdParam.extend({
  workspaceId: z.string().min(1).max(128),
});

const connectionBase = z.object({
  id: z.string(),
  client: z.object({ id: z.string(), name: z.string() }),
  scopes: z.array(z.enum(APP_SCOPES)),
  createdAt: responseTimestamp,
});

export const userAppConnectionSchema = connectionBase
  .extend({
    workspace: z.object({ id: z.string(), name: z.string(), slug: z.string() }),
  })
  .openapi("UserAppConnection");

export const workspaceAppConnectionSchema = connectionBase
  .extend({
    user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  })
  .openapi("WorkspaceAppConnection");
