import { GlobeIcon } from "lucide-react";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateProjectSetting } from "@/hooks/mutations/project/use-update-project-setting";
import { toast } from "@/lib/toast";
import type { Project } from "@/types/project";

export function useToggleProjectPublic(
  project: Project | undefined,
  workspaceId: string | undefined,
) {
  const { t } = useTranslation();
  const updateSetting = useUpdateProjectSetting(project, workspaceId);

  return useCallback(async () => {
    try {
      if (await updateSetting({ isPublic: !project?.isPublic })) {
        toast.success(t("settings:projectVisibility.toastUpdated"), {
          icon: GlobeIcon,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:projectVisibility.toastUpdateError"),
      );
    }
  }, [project?.isPublic, updateSetting, t]);
}
