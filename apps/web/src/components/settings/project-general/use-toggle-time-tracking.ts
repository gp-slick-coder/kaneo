import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateProjectSetting } from "@/hooks/mutations/project/use-update-project-setting";
import { toast } from "@/lib/toast";
import type { Project } from "@/types/project";

export function useToggleTimeTracking(
  project: Project | undefined,
  workspaceId: string | undefined,
) {
  const { t } = useTranslation();
  const updateSetting = useUpdateProjectSetting(project, workspaceId);

  return useCallback(
    async (enabled: boolean) => {
      try {
        await updateSetting({ timeTrackingEnabled: enabled });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("settings:projectGeneral.toastUpdateError"),
        );
      }
    },
    [updateSetting, t],
  );
}
