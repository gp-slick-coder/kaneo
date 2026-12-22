import type { OAuthAppScope } from "@/fetchers/oauth-app/get-authorization-request";

export const scopeLabelKeys = {
  "tasks:read": "auth:oauthApp.scopes.tasksRead",
  "tasks:write": "auth:oauthApp.scopes.tasksWrite",
  "comments:write": "auth:oauthApp.scopes.commentsWrite",
  "webhooks:write": "auth:oauthApp.scopes.webhooksWrite",
} as const satisfies Record<OAuthAppScope, string>;
