import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import useUpdateProject from "@/hooks/mutations/project/use-update-project";
import { toast } from "@/lib/toast";
import type { Project } from "@/types/project";

export function useToggleTimeTracking(
  project: Project | undefined,
  workspaceId: string | undefined,
  flushPendingSave: () => Promise<boolean>,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { mutateAsync: updateProject } = useUpdateProject();
  const savingRef = useRef(false);

  return useCallback(
    async (enabled: boolean) => {
      if (!project || savingRef.current) return;
      savingRef.current = true;

      try {
        // The update replaces name, key, and description too, so save any
        // pending edits from the form first instead of overwriting them.
        if (!(await flushPendingSave())) {
          throw new Error(t("settings:projectGeneral.toastUpdateError"));
        }
        const current =
          queryClient.getQueryData<Project>([
            "projects",
            workspaceId,
            project.id,
          ]) ?? project;
        await updateProject({
          id: current.id,
          name: current.name,
          slug: current.slug,
          description: current.description || "",
          icon: current.icon || "Layout",
          isPublic: !!current.isPublic,
          timeTrackingEnabled: enabled,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["projects"] }),
          queryClient.invalidateQueries({
            queryKey: ["projects", workspaceId],
          }),
          queryClient.invalidateQueries({
            queryKey: ["projects", workspaceId, project.id],
          }),
        ]);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("settings:projectGeneral.toastUpdateError"),
        );
      } finally {
        savingRef.current = false;
      }
    },
    [project, workspaceId, flushPendingSave, updateProject, queryClient, t],
  );
}
