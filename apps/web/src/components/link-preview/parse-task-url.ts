import { isReservedWorkspaceSlug } from "@/lib/utils/create-workspace-slug";
import { getInstancePath } from "./get-instance-path";

export type TaskLink =
  | { taskId: string }
  | { workspaceSlug: string; ticketId: string };

const TASK_PATH =
  /^\/dashboard\/workspace\/[^/]+\/project\/[^/]+\/task\/([^/]+)\/?$/;
// The short form that "Copy link" produces, see lib/task-link.ts.
const TICKET_PATH = /^\/([^/]+)\/task\/([^/]+)(?:\/[^/]*)?\/?$/;

/** A link to a task of this instance. */
export function parseTaskUrl(value: string): TaskLink | null {
  const path = getInstancePath(value);
  if (!path) return null;

  const taskId = path.match(TASK_PATH)?.[1];
  if (taskId) return { taskId };

  const [, slug, ticket] = path.match(TICKET_PATH) ?? [];
  if (!slug || !ticket) return null;
  try {
    const workspaceSlug = decodeURIComponent(slug);
    const ticketId = decodeURIComponent(ticket);
    if (isReservedWorkspaceSlug(workspaceSlug) || !/.-\d+$/.test(ticketId)) {
      return null;
    }
    return { workspaceSlug, ticketId };
  } catch {
    return null;
  }
}
