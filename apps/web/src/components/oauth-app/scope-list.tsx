import { useTranslation } from "react-i18next";
import type { OAuthAppScope } from "@/fetchers/oauth-app/get-authorization-request";

const scopeKeys = {
  "tasks:read": "auth:oauthApp.scopes.tasksRead",
  "tasks:write": "auth:oauthApp.scopes.tasksWrite",
  "comments:write": "auth:oauthApp.scopes.commentsWrite",
  "webhooks:write": "auth:oauthApp.scopes.webhooksWrite",
} as const satisfies Record<OAuthAppScope, string>;

export function ScopeList({ scopes }: { scopes: OAuthAppScope[] }) {
  const { t } = useTranslation();
  return (
    <ul className="flex list-disc flex-col gap-0.5 ps-4">
      {scopes.map((scope) => (
        <li key={scope} className="whitespace-normal">
          {t(scopeKeys[scope])}
        </li>
      ))}
    </ul>
  );
}
