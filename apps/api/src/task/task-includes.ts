import getActivities from "../activity/controllers/get-activities";
import { activityListSchema } from "../activity/response";
import getComments from "../comment/controllers/get-comments";
import { commentListSchema } from "../comment/response";
import { z } from "../openapi";

export const TASK_INCLUDES = ["comments", "activity"] as const;
export type TaskInclude = (typeof TASK_INCLUDES)[number];

export const taskIncludeQuery = z
  .string()
  .max(100)
  .optional()
  .transform((value, ctx) => {
    const parts = [
      ...new Set(
        (value ?? "")
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean),
      ),
    ];
    const unknown = parts.filter(
      (part) => !TASK_INCLUDES.includes(part as TaskInclude),
    );
    if (unknown.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `Unknown include: ${unknown.join(", ")}. Use ${TASK_INCLUDES.join(", ")}.`,
      });
      return z.NEVER;
    }
    return parts as TaskInclude[];
  })
  .openapi({
    type: "string",
    description:
      "Comma-separated extras to return with the task: comments (oldest first), activity (newest first, including comments). Saves separate requests to the comment and activity endpoints.",
    example: "comments,activity",
  });

export const taskIncludesSchema = z.object({
  comments: commentListSchema.optional().openapi({
    description: "The task's comments, when include contains comments.",
  }),
  activities: activityListSchema.optional().openapi({
    description: "The task's activity feed, when include contains activity.",
  }),
});

/** Loads the extras named in `include` for a task the caller may read. */
export async function loadTaskIncludes(
  taskId: string,
  viewerId: string,
  include: readonly TaskInclude[],
) {
  const [comments, activities] = await Promise.all([
    include.includes("comments") ? getComments(taskId) : undefined,
    include.includes("activity") ? getActivities(taskId, viewerId) : undefined,
  ]);
  return {
    ...(comments ? { comments } : {}),
    ...(activities ? { activities } : {}),
  };
}
