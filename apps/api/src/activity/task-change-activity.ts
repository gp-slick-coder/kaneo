import type { activityTable } from "../database/schema";

type NewActivity = typeof activityTable.$inferInsert;

/**
 * The `eventData` each task change entry is written with. Rows written before
 * a field existed keep their old shape, so readers still check what is there.
 */
export type TaskChangeEventData = {
  title_changed: { oldTitle: string; newTitle: string };
  status_changed: { oldStatus: string; newStatus: string };
  priority_changed: {
    oldPriority: string | null;
    newPriority: string | null;
  };
  // A zone is only written when the due date has one.
  due_date_changed: {
    oldDueDate: string | null;
    newDueDate: string | null;
    oldDueDateTimeZone?: string;
    newDueDateTimeZone?: string;
  };
  assignee_changed: {
    newAssigneeId: string;
    newAssignee?: string;
    isSelfAssigned: boolean;
    oldAssigneeId: string | null;
  };
  // System unassignments after someone loses project access are written as
  // `{}` and never merge.
  unassigned: { oldAssigneeId?: string | null };
  moved: {
    fromProjectId: string;
    fromProjectName: string;
    toProjectId: string;
    toProjectName: string;
    oldStatus: string;
    newStatus: string;
  };
  // Values are stored as the field keeps them (multiselect as a JSON array);
  // an empty value is null. The name and project are the field's at the time;
  // the project stays known after the task moves or the field is deleted.
  custom_field_changed: {
    fieldId: string;
    projectId: string;
    fieldName: string;
    fieldType: string;
    oldValue: string | null;
    newValue: string | null;
  };
};

export type TaskChangeType = keyof TaskChangeEventData;

export type TaskChange = {
  [Type in TaskChangeType]: {
    type: Type;
    eventData: TaskChangeEventData[Type];
  };
}[TaskChangeType];

/**
 * Which changes fold into each other, and the old/new fields merging keeps.
 * Assigning and unassigning are the same kind of change, so they merge.
 */
export const MERGEABLE_TASK_CHANGES = {
  title_changed: { kind: "title", fields: ["oldTitle", "newTitle"] },
  status_changed: { kind: "status", fields: ["oldStatus", "newStatus"] },
  priority_changed: {
    kind: "priority",
    fields: ["oldPriority", "newPriority"],
  },
  due_date_changed: {
    kind: "dueDate",
    fields: ["oldDueDate", "newDueDate"],
    zoneFields: ["oldDueDateTimeZone", "newDueDateTimeZone"],
  },
  assignee_changed: {
    kind: "assignee",
    fields: ["oldAssigneeId", "newAssigneeId"],
  },
  unassigned: { kind: "assignee", fields: ["oldAssigneeId"] },
  custom_field_changed: {
    kind: "customField",
    fields: ["oldValue", "newValue"],
    // Only entries for the same field merge.
    sameKey: "fieldId",
  },
} as const satisfies {
  [Type in Exclude<TaskChangeType, "moved">]: {
    kind: string;
    fields: ReadonlyArray<keyof TaskChangeEventData[Type]>;
    // A field both entries must share to merge, e.g. the same custom field.
    sameKey?: keyof TaskChangeEventData[Type];
    // Time zones belonging to the old and new value, absent when unknown.
    zoneFields?: readonly [
      keyof TaskChangeEventData[Type],
      keyof TaskChangeEventData[Type],
    ];
  };
};

/** A history row for a task change, typed by its kind. */
export function taskChangeActivity<Type extends TaskChangeType>(
  base: Omit<NewActivity, "type" | "eventData" | "content">,
  type: Type,
  eventData: TaskChangeEventData[Type],
): NewActivity & TaskChange {
  return { ...base, type, content: null, eventData } as NewActivity &
    TaskChange;
}

/**
 * A stored task change as readers see it. Older rows can lack any field, and
 * system unassignments are `{}`, so every field is optional.
 */
export type StoredTaskChange = {
  [Type in TaskChangeType]: {
    type: Type;
    eventData: Partial<TaskChangeEventData[Type]>;
  };
}[TaskChangeType];

// Every task change type, merged or not; a new type fails to compile here
// until readers recognise it.
const TASK_CHANGE_TYPES = {
  title_changed: true,
  status_changed: true,
  priority_changed: true,
  due_date_changed: true,
  assignee_changed: true,
  unassigned: true,
  moved: true,
  custom_field_changed: true,
} as const satisfies Record<TaskChangeType, true>;

function isTaskChangeType(type: string): type is TaskChangeType {
  return Object.hasOwn(TASK_CHANGE_TYPES, type);
}

/**
 * Reads a history row as a task change, or null when it is another kind of
 * entry or its `eventData` is not an object.
 */
export function readTaskChange(row: {
  type: string;
  eventData?: unknown;
}): StoredTaskChange | null {
  const { type, eventData } = row;
  if (!isTaskChangeType(type)) return null;
  if (!eventData || typeof eventData !== "object" || Array.isArray(eventData))
    return null;
  return { type, eventData } as StoredTaskChange;
}
