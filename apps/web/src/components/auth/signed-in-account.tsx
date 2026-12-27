import { useTranslation } from "react-i18next";
import { authLinkClassName } from "@/components/auth/auth-link-class";
import { cn } from "@/lib/cn";

type SignedInAccountProps = {
  email: string;
  disabled: boolean;
  onSwitch: () => void;
};

export function SignedInAccount({
  email,
  disabled,
  onSwitch,
}: SignedInAccountProps) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 items-center justify-between gap-3">
      <span className="truncate" title={email}>
        {email}
      </span>
      <button
        type="button"
        className={cn(authLinkClassName, "shrink-0 focus-visible:ring-inset")}
        disabled={disabled}
        onClick={onSwitch}
      >
        {t("auth:invitation.switchAccount")}
      </button>
    </span>
  );
}
