import { z } from "../openapi";

export const projectParam = z.object({ id: z.string() });

export const workspaceIdQuery = z.object({ workspaceId: z.string() });

export const listProjectsQuery = z.object({
  workspaceId: z.string(),
  includeArchived: z.string().optional().openapi({
    description: 'Pass "true" to include archived projects in the list.',
  }),
});

export const createProjectBody = z.object({
  name: z.string(),
  workspaceId: z.string(),
  icon: z.string(),
  slug: z.string(),
});

// Every field is optional: an omitted field keeps its stored value, so a
// client can change one setting without resending (and overwriting) the rest.
export const updateProjectBody = z.object({
  name: z.string().optional(),
  icon: z.string().optional(),
  slug: z.string().optional(),
  description: z.string().optional(),
  isPublic: z.boolean().optional(),
  includeSubtasks: z.boolean().optional(),
  timeTrackingEnabled: z.boolean().optional().openapi({
    description:
      "Shows the time tracking area on this project's tasks. Omit to keep the current value.",
  }),
});

export const reorderProjectsBody = z.object({
  // Positions express a relative order only; the controller renumbers the
  // workspace to 0..n-1, so the values just have to be sane.
  projects: z
    .array(z.object({ id: z.string(), position: z.number().int().min(0) }))
    .min(1),
});

export const uploadProjectBackgroundBody = z.object({
  contentType: z.string(),
  size: z.number(),
});

export const finalizeProjectBackgroundBody = z.object({
  key: z.string(),
  contentType: z.string(),
  version: z.string(),
  size: z.number(),
});
export const moveProjectBody = z.object({ workspaceId: z.string().min(1) });
