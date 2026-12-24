import type { TaskChangeEventData } from "./task-change-activity";

/**
 * Task changes whose details belong to a project the viewer may not see, and
 * the `eventData` keys naming those projects. The history redacts by these
 * keys and search only matches what they let through, so list a new kind here.
 */
export const PROJECT_SCOPED_HISTORY = {
  custom_field_changed: ["projectId"],
  moved: ["fromProjectId", "toProjectId"],
} as const satisfies {
  [Type in keyof TaskChangeEventData]?: ReadonlyArray<
    keyof TaskChangeEventData[Type]
  >;
};

export type ProjectScopedHistory = typeof PROJECT_SCOPED_HISTORY;
