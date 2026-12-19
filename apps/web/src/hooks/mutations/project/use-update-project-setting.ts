import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import type { UpdateProjectRequest } from "@/fetchers/project/update-project";
import useUpdateProject from "@/hooks/mutations/project/use-update-project";
import type { Project } from "@/types/project";

export type ProjectSettingPatch = Partial<
  Pick<UpdateProjectRequest, "isPublic" | "timeTrackingEnabled">
>;

type Options = {
  // Runs first, e.g. to save pending form edits. Returning false aborts.
  beforeSave?: () => Promise<boolean>;
};

export class ProjectSettingSaveAborted extends Error {}

// Saves one project switch. The update endpoint replaces the whole project,
// so the body is rebuilt here from the freshest cached project.
export function useUpdateProjectSetting(
  project: Project | undefined,
  workspaceId: string | undefined,
  { beforeSave }: Options = {},
) {
  const queryClient = useQueryClient();
  const { mutateAsync: updateProject } = useUpdateProject();
  const savingRef = useRef(false);

  return useCallback(
    async (patch: ProjectSettingPatch): Promise<boolean> => {
      if (!project || savingRef.current) return false;
      savingRef.current = true;

      try {
        if (beforeSave && !(await beforeSave())) {
          throw new ProjectSettingSaveAborted();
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
          ...patch,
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
        return true;
      } finally {
        savingRef.current = false;
      }
    },
    [project, workspaceId, beforeSave, updateProject, queryClient],
  );
}
