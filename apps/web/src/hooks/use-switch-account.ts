import { useTranslation } from "react-i18next";
import useSignOut, { type SignInSearch } from "@/hooks/mutations/use-sign-out";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { toast } from "@/lib/toast";

/** Signs out to sign-in, where another account can take over. */
export function useSwitchAccount(signInSearch: string | SignInSearch) {
  const { t } = useTranslation();
  const { data: config } = useGetConfig();
  const { mutateAsync: signOut, isPending: isSwitching } = useSignOut(
    config?.customOAuthLogoutUrl,
    signInSearch,
  );

  const switchAccount = async () => {
    try {
      await signOut();
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t("navigation:userMenu.signOutFailed"),
      );
    }
  };

  return { switchAccount, isSwitching };
}
