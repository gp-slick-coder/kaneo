export const appConnectionKeys = {
  all: ["oauth-app-connections"] as const,
  mine: () => [...appConnectionKeys.all, "me"] as const,
  workspace: (workspaceId: string | undefined) =>
    [...appConnectionKeys.all, "workspace", workspaceId] as const,
};
