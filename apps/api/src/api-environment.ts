import type { AppGrant } from "./app-integration/oauth/app-grant";
import type { BaseVariables } from "./openapi";

export type AppEnvironment = {
  Variables: Omit<BaseVariables, "userEmail">;
};

export type ApiEnvironment = {
  Variables: BaseVariables & {
    apiKeyHeaders?: Record<string, string>;
    workspaceId?: string;
    appGrant?: AppGrant;
  };
};
