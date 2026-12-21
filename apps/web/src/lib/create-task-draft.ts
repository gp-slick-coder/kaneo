import type { TaskRecurrence } from "@/types/task/recurrence";

/**
 * Browser-local copy of an unsaved "new task" dialog, so a reload or a closed
 * tab does not throw away what was typed.
 *
 * Drafts are scoped to one user, one workspace and the place the dialog was
 * opened from (a project, a parent task or the workspace as a whole). Two tabs
 * share a scope's draft and the last write wins. Drafts expire after a day,
 * the same time after which the server drops images uploaded into them.
 */

const PREFIX = "kaneo:create-task-draft:";
const VERSION = 1;
export const CREATE_TASK_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

const PRIORITIES = ["no-priority", "low", "medium", "high", "urgent"] as const;
const FREQUENCIES = ["daily", "weekly", "monthly", "yearly"] as const;

export type CreateTaskDraftPriority = (typeof PRIORITIES)[number];

export type CreateTaskDraft = {
  title: string;
  description: string;
  priority: CreateTaskDraftPriority;
  assigneeId: string;
  startDate?: string;
  dueDate?: string;
  recurrence: TaskRecurrence | null;
  chosenStatus?: { slug: string; columnId?: string };
  selectedProjectId: string;
  labels: { id: string; name: string; color: string }[];
  customFieldValues: Record<string, string>;
  stagedAssetIds: string[];
};

export function createTaskDraftKey({
  userId,
  workspaceId,
  projectId,
  parentTaskId,
}: {
  userId: string;
  workspaceId: string;
  projectId?: string;
  parentTaskId?: string;
}) {
  const scope = parentTaskId
    ? `subtask:${parentTaskId}`
    : projectId
      ? `project:${projectId}`
      : "workspace";
  return `${PREFIX}${userId}:${workspaceId}:${scope}`;
}

export function isCreateTaskDraftEmpty(draft: CreateTaskDraft) {
  return (
    !draft.title.trim() &&
    !draft.description.trim() &&
    draft.priority === "no-priority" &&
    !draft.assigneeId &&
    !draft.startDate &&
    !draft.dueDate &&
    !draft.recurrence &&
    !draft.chosenStatus &&
    !draft.selectedProjectId &&
    draft.labels.length === 0 &&
    Object.keys(draft.customFieldValues).length === 0 &&
    draft.stagedAssetIds.length === 0
  );
}

export function readCreateTaskDraft(
  key: string,
  now = Date.now(),
): CreateTaskDraft | null {
  try {
    removeExpiredDrafts(now);
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const draft = parseRecord(stored, now);
    if (!draft || isCreateTaskDraftEmpty(draft)) {
      localStorage.removeItem(key);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeCreateTaskDraft(
  key: string,
  draft: CreateTaskDraft,
  now = Date.now(),
) {
  try {
    if (isCreateTaskDraftEmpty(draft)) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(
        key,
        JSON.stringify({ version: VERSION, savedAt: now, draft }),
      );
    }
  } catch {
    // A full quota or blocked site data only costs the restore.
  }
}

export function clearCreateTaskDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing was stored if storage is unavailable.
  }
}

/** Removes every user's drafts, e.g. on sign-out on a shared computer. */
export function clearAllCreateTaskDrafts() {
  try {
    for (const key of draftKeys()) localStorage.removeItem(key);
  } catch {
    // Nothing was stored if storage is unavailable.
  }
}

function draftKeys() {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(PREFIX)) keys.push(key);
  }
  return keys;
}

function removeExpiredDrafts(now: number) {
  for (const key of draftKeys()) {
    const stored = localStorage.getItem(key);
    if (!stored || !parseRecord(stored, now)) localStorage.removeItem(key);
  }
}

// A cast would let a stale or hand-edited value through and break the dialog,
// so every field is checked and anything unexpected falls back to its default.
function parseRecord(stored: string, now: number): CreateTaskDraft | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.version !== VERSION) return null;
  const { savedAt, draft } = parsed;
  if (
    typeof savedAt !== "number" ||
    savedAt > now ||
    now - savedAt > CREATE_TASK_DRAFT_TTL_MS ||
    !isRecord(draft)
  ) {
    return null;
  }

  return {
    title: asString(draft.title),
    description: asString(draft.description),
    priority:
      PRIORITIES.find((value) => value === draft.priority) ?? "no-priority",
    assigneeId: asString(draft.assigneeId),
    startDate: asDate(draft.startDate),
    dueDate: asDate(draft.dueDate),
    recurrence: asRecurrence(draft.recurrence),
    chosenStatus: asStatus(draft.chosenStatus),
    selectedProjectId: asString(draft.selectedProjectId),
    labels: Array.isArray(draft.labels)
      ? draft.labels.flatMap((label) =>
          isRecord(label) &&
          typeof label.name === "string" &&
          label.name &&
          typeof label.color === "string"
            ? [{ id: asString(label.id), name: label.name, color: label.color }]
            : [],
        )
      : [],
    customFieldValues: isRecord(draft.customFieldValues)
      ? Object.fromEntries(
          Object.entries(draft.customFieldValues).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : {},
    stagedAssetIds: Array.isArray(draft.stagedAssetIds)
      ? draft.stagedAssetIds.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        )
      : [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function asDate(value: unknown) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value
    : undefined;
}

function asStatus(value: unknown): CreateTaskDraft["chosenStatus"] {
  if (!isRecord(value) || typeof value.slug !== "string" || !value.slug)
    return undefined;
  return typeof value.columnId === "string"
    ? { slug: value.slug, columnId: value.columnId }
    : { slug: value.slug };
}

function asRecurrence(value: unknown): TaskRecurrence | null {
  if (
    !isRecord(value) ||
    !FREQUENCIES.some((frequency) => frequency === value.frequency) ||
    typeof value.interval !== "number" ||
    !Number.isInteger(value.interval) ||
    value.interval < 1 ||
    typeof value.timeZone !== "string"
  ) {
    return null;
  }
  const recurrence: TaskRecurrence = {
    frequency: value.frequency as TaskRecurrence["frequency"],
    interval: value.interval,
    timeZone: value.timeZone,
  };
  if (Array.isArray(value.weekdays)) {
    recurrence.weekdays = value.weekdays.filter(
      (day): day is number =>
        typeof day === "number" &&
        Number.isInteger(day) &&
        day >= 0 &&
        day <= 6,
    );
  }
  return recurrence;
}
