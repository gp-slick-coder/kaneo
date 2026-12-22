import { useTranslation } from "react-i18next";
import { scopeLabelKeys } from "@/components/oauth-app/scope-labels";
import type { OAuthAppScope } from "@/fetchers/oauth-app/get-authorization-request";

export function ScopeList({ scopes }: { scopes: OAuthAppScope[] }) {
  const { t } = useTranslation();
  return (
    <ul className="flex list-disc flex-col gap-0.5 ps-4">
      {scopes.map((scope) => (
        <li key={scope} className="whitespace-normal">
          {t(scopeLabelKeys[scope])}
        </li>
      ))}
    </ul>
  );
}
