type EventData = Record<string, unknown>;

export type MergeableActivity = {
  type: string;
  eventData?: unknown;
};

// Assigning and unassigning are the same kind of change, so they merge.
const KIND_BY_TYPE: Record<string, string> = {
  title_changed: "title",
  status_changed: "status",
  priority_changed: "priority",
  due_date_changed: "dueDate",
  assignee_changed: "assignee",
  unassigned: "assignee",
};

const FROM_TO: Record<string, [from: string, to: string]> = {
  title: ["oldTitle", "newTitle"],
  status: ["oldStatus", "newStatus"],
  priority: ["oldPriority", "newPriority"],
  dueDate: ["oldDueDate", "newDueDate"],
};

export function activityKind(type: string) {
  return KIND_BY_TYPE[type];
}

function data(activity: MergeableActivity): EventData {
  const value = activity.eventData;
  return value && typeof value === "object" ? (value as EventData) : {};
}

/**
 * Folds `next` into `previous`, which must be of the same kind. Returns the
 * combined entry, or null when the changes cancel out and nothing is left to
 * show.
 */
export function mergeActivity(
  previous: MergeableActivity,
  next: MergeableActivity,
): MergeableActivity | null {
  const kind = activityKind(next.type);
  const before = data(previous);
  const after = data(next);

  if (kind === "assignee") {
    const merged: EventData = { ...after };
    // Older entries never recorded who was assigned before; keep them.
    if (!("oldAssigneeId" in before))
      return { type: next.type, eventData: merged };
    merged.oldAssigneeId = before.oldAssigneeId;
    const newAssigneeId =
      next.type === "unassigned" ? null : (after.newAssigneeId ?? null);
    return (before.oldAssigneeId ?? null) === newAssigneeId
      ? null
      : { type: next.type, eventData: merged };
  }

  const fields = kind ? FROM_TO[kind] : undefined;
  if (!fields) throw new Error(`Cannot merge activity type ${next.type}`);
  const [from, to] = fields;
  const original = before[from] ?? null;
  const latest = after[to] ?? null;
  if (original === latest) return null;
  return {
    type: next.type,
    eventData: { ...before, ...after, [from]: original, [to]: latest },
  };
}
