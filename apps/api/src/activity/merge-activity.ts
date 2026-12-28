import {
  MERGEABLE_TASK_CHANGES,
  readTaskChange,
  type TaskChangeEventData,
} from "./task-change-activity";

export type MergeableActivity = {
  type: string;
  eventData?: unknown;
};

function mergeable(type: string) {
  return Object.hasOwn(MERGEABLE_TASK_CHANGES, type)
    ? MERGEABLE_TASK_CHANGES[type as keyof typeof MERGEABLE_TASK_CHANGES]
    : undefined;
}

export function activityKind(type: string): string | undefined {
  return mergeable(type)?.kind;
}

// Read by the field names in MERGEABLE_TASK_CHANGES, which are checked
// against the written shapes.
function data(activity: MergeableActivity): Record<string, unknown> {
  return readTaskChange(activity)?.eventData ?? {};
}

function assigneeData(
  activity: MergeableActivity,
): Partial<TaskChangeEventData["assignee_changed"]> {
  const change = readTaskChange(activity);
  return change?.type === "assignee_changed" || change?.type === "unassigned"
    ? change.eventData
    : {};
}

// The fields an entry must carry for merging to be safe. Anything else, such
// as entries from before merging existed or unassignments the system makes
// when someone loses project access (written as `{}`), stays a separate entry.
function requiredFields(type: string): readonly string[] | undefined {
  return mergeable(type)?.fields;
}

/** Whether `next` can be folded into `previous`. */
export function canMerge(previous: MergeableActivity, next: MergeableActivity) {
  const kind = activityKind(next.type);
  if (!kind || activityKind(previous.type) !== kind) return false;
  const rule = mergeable(next.type);
  const key = rule && "sameKey" in rule ? rule.sameKey : undefined;
  if (key && (!data(next)[key] || data(previous)[key] !== data(next)[key]))
    return false;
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

  if (kind === "assignee") {
    const after = assigneeData(next);
    const original = assigneeData(previous).oldAssigneeId ?? null;
    const latest =
      next.type === "unassigned" ? null : (after.newAssigneeId ?? null);
    return original === latest
      ? null
      : {
          type: next.type,
          eventData: { ...after, oldAssigneeId: original },
        };
  }

  const before = data(previous);
  const after = data(next);

  const fields = requiredFields(next.type);
  if (!fields || fields.length !== 2)
    throw new Error(`Cannot merge activity type ${next.type}`);
  const [from, to] = fields as [string, string];
  const original = before[from] ?? null;
  const latest = after[to] ?? null;
  const rule = mergeable(next.type);
  const zones: Record<string, unknown> = {};
  if (rule && "zoneFields" in rule) {
    const [fromZone, toZone] = rule.zoneFields;
    // Undefined drops the key, so a zone never outlives its date.
    zones[fromZone] = before[fromZone] ?? undefined;
    zones[toZone] = after[toZone] ?? undefined;
    if (original === latest && zones[fromZone] === zones[toZone]) return null;
  } else if (original === latest) return null;
  return {
    type: next.type,
    eventData: {
      ...before,
      ...after,
      [from]: original,
      [to]: latest,
      ...zones,
    },
  };
}
