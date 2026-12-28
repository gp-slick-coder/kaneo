import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Shows the `error` code a failed company sign-in returns with. */
export function ProviderErrorAlert({ error }: { error: string }) {
  const { t } = useTranslation();

  return (
    <Alert variant="error">
      <CircleAlert />
      <AlertDescription>
        {t(`auth:signIn.errors.${error.replace(/[._]+/g, "_").toLowerCase()}`, {
          defaultValue: error.replace(/_/g, " "),
        })}
      </AlertDescription>
    </Alert>
  );
}
