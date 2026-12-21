import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import type { UpdateProjectRequest } from "@/fetchers/project/update-project";
import useUpdateProject from "@/hooks/mutations/project/use-update-project";
import type { Project } from "@/types/project";

export type ProjectSettingPatch = Partial<
  Pick<UpdateProjectRequest, "isPublic" | "timeTrackingEnabled">
>;

// Saves one project switch. Only the changed setting is sent, so pending or
// concurrent edits of other project fields are left alone.
export function useUpdateProjectSetting(
  project: Project | undefined,
  workspaceId: string | undefined,
) {
  const queryClient = useQueryClient();
  const { mutateAsync: updateProject } = useUpdateProject();
  const savingRef = useRef(false);

  return useCallback(
    async (patch: ProjectSettingPatch): Promise<boolean> => {
      if (!project || savingRef.current) return false;
      savingRef.current = true;

      try {
        await updateProject({ id: project.id, ...patch });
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
    [project, workspaceId, updateProject, queryClient],
  );
}
