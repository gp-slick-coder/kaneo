import type { AppScope } from "./scopes";

/** What an app access token may do: act as one user in one workspace. */
export type AppGrant = {
  grantId: string;
  clientId: string;
  clientName: string;
  userId: string;
  workspaceId: string;
  scopes: AppScope[];
};
