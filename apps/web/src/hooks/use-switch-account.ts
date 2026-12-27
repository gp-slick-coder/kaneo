import { useTranslation } from "react-i18next";
import useSignOut from "@/hooks/mutations/use-sign-out";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { toast } from "@/lib/toast";

/** Signs out and returns to `returnPath` once another account has signed in. */
export function useSwitchAccount(returnPath: string) {
  const { t } = useTranslation();
  const { data: config } = useGetConfig();
  const { mutateAsync: signOut, isPending: isSwitching } = useSignOut(
    config?.customOAuthLogoutUrl,
    returnPath,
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
