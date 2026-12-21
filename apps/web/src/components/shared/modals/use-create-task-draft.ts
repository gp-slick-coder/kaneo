import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import {
  type CreateTaskDraft,
  clearCreateTaskDraft,
  createTaskDraftKey,
  readCreateTaskDraft,
  writeCreateTaskDraft,
} from "@/lib/create-task-draft";

const SAVE_DELAY_MS = 300;

/**
 * Restores the create-task dialog's last unsaved draft once on mount and keeps
 * saving it while the user edits. `schedule` takes a reader for the current
 * form so description keystrokes can save without re-rendering the dialog.
 */
export function useCreateTaskDraft({
  workspaceId,
  projectId,
  parentTaskId,
}: {
  workspaceId?: string;
  projectId?: string;
  parentTaskId?: string;
}) {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;
  const key =
    userId && workspaceId
      ? createTaskDraftKey({ userId, workspaceId, projectId, parentTaskId })
      : null;
  const keyRef = useRef(key);
  keyRef.current = key;

  const [initialDraft] = useState(() =>
    key ? readCreateTaskDraft(key) : null,
  );
  const [restored, setRestored] = useState(initialDraft !== null);
  const readRef = useRef<(() => CreateTaskDraft) | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dirtyRef = useRef(false);
  // Skips rewriting an unchanged draft, so reopening it does not extend its
  // lifetime past that of the images uploaded into it.
  const lastSavedRef = useRef(initialDraft ? JSON.stringify(initialDraft) : "");

  const flush = useCallback(() => {
    clearTimeout(timerRef.current);
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    const draftKey = keyRef.current;
    const read = readRef.current;
    if (!draftKey || !read) return;
    const draft = read();
    const serialized = JSON.stringify(draft);
    if (serialized === lastSavedRef.current) return;
    lastSavedRef.current = serialized;
    writeCreateTaskDraft(draftKey, draft);
  }, []);

  const schedule = useCallback(
    (read: () => CreateTaskDraft) => {
      readRef.current = read;
      dirtyRef.current = true;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  const discard = useCallback(() => {
    clearTimeout(timerRef.current);
    dirtyRef.current = false;
    lastSavedRef.current = "";
    if (keyRef.current) clearCreateTaskDraft(keyRef.current);
    setRestored(false);
  }, []);

  // Pending edits are written before a reload or tab close and when the
  // dialog unmounts for any reason other than a submit or discard.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flush();
    };
  }, [flush]);

  return { initialDraft, restored, schedule, discard };
}
