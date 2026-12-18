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

// The fields an entry must carry for merging to be safe. Anything else, such
// as entries from before merging existed or unassignments the system makes
// when someone loses project access (written as `{}`), stays a separate entry.
function requiredFields(type: string) {
  const kind = activityKind(type);
  if (kind === "assignee")
    return type === "unassigned"
      ? ["oldAssigneeId"]
      : ["oldAssigneeId", "newAssigneeId"];
  return kind ? FROM_TO[kind] : undefined;
}

/** Whether `next` can be folded into `previous`. */
export function canMerge(previous: MergeableActivity, next: MergeableActivity) {
  const kind = activityKind(next.type);
  if (!kind || activityKind(previous.type) !== kind) return false;
  return [previous, next].every((activity) => {
    const fields = requiredFields(activity.type);
    const values = data(activity);
    return fields?.every((field) => field in values) ?? false;
  });
}

/**
 * Folds `next` into `previous`; check `canMerge` first. Returns the combined
 * entry, or null when the changes cancel out and nothing is left to show.
 */
export function mergeActivity(
  previous: MergeableActivity,
  next: MergeableActivity,
): MergeableActivity | null {
  const kind = activityKind(next.type);
  const before = data(previous);
  const after = data(next);

  if (kind === "assignee") {
    const original = before.oldAssigneeId ?? null;
    const latest =
      next.type === "unassigned" ? null : (after.newAssigneeId ?? null);
    return original === latest
      ? null
      : {
          type: next.type,
          eventData: { ...after, oldAssigneeId: original },
        };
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
