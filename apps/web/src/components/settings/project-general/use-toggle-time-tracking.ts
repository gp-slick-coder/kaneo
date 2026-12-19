import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  ProjectSettingSaveAborted,
  useUpdateProjectSetting,
} from "@/hooks/mutations/project/use-update-project-setting";
import { toast } from "@/lib/toast";
import type { Project } from "@/types/project";

export function useToggleTimeTracking(
  project: Project | undefined,
  workspaceId: string | undefined,
  flushPendingSave: () => Promise<boolean>,
) {
  const { t } = useTranslation();
  // The update also resends name, key, and description, so pending edits
  // from the General form are saved first instead of being overwritten.
  const updateSetting = useUpdateProjectSetting(project, workspaceId, {
    beforeSave: flushPendingSave,
  });

  return useCallback(
    async (enabled: boolean) => {
      try {
        await updateSetting({ timeTrackingEnabled: enabled });
      } catch (error) {
        toast.error(
          error instanceof Error &&
            !(error instanceof ProjectSettingSaveAborted)
            ? error.message
            : t("settings:projectGeneral.toastUpdateError"),
        );
      }
    },
    [updateSetting, t],
  );
}
