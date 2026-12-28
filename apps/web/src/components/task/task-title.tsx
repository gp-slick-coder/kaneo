import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";

import { AuthContext } from "@/components/providers/auth-provider";
import { useUpdateTaskTitle } from "@/hooks/mutations/task/use-update-task-title";
import useGetTask from "@/hooks/queries/task/use-get-task";
import { useAutoGrowTextarea } from "@/hooks/use-auto-grow-textarea";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { detachedSaveQueues } from "@/lib/detached-save-queues";
import { isComposing } from "@/lib/is-composing";
import { stripLineBreaks } from "@/lib/strip-line-breaks";
import { createTitleSaveQueue } from "@/lib/title-save-queue";
import { toast } from "@/lib/toast";

const titleSaveQueue = createTitleSaveQueue();
detachedSaveQueues.add(titleSaveQueue);

type TaskTitleProps = {
  taskId: string;
  size?: "md" | "lg";
};

export default function TaskTitle({ taskId, size = "md" }: TaskTitleProps) {
  const { t } = useTranslation();
  const { data: task } = useGetTask(taskId);
  const { mutateAsync: updateTaskTitle } = useUpdateTaskTitle();
  const { canUpdateTasks } = useWorkspacePermission();
  const ownerId = useContext(AuthContext).user?.id ?? "";
  const ownerIdRef = useRef(ownerId);
  ownerIdRef.current = ownerId;
  // Signing out saves what is waiting first; nothing new is taken meanwhile.
  const savesPaused = useSyncExternalStore(
    titleSaveQueue.subscribe,
    () => titleSaveQueue.isPaused(ownerId),
    () => false,
  );
  const canEdit = canUpdateTasks() && !savesPaused;
  const taskRef = useRef(task);
  const updateTaskRef = useRef(updateTaskTitle);
  const tRef = useRef(t);
  const acknowledgedTitleRef = useRef(task?.title ?? "");
  const pendingTitleRef = useRef<string | null>(null);

  useEffect(() => {
    taskRef.current = task;
    updateTaskRef.current = updateTaskTitle;
    tRef.current = t;
  }, [task, updateTaskTitle, t]);

  const [title, setTitle] = useState(task?.title ?? "");
  const textareaRef = useAutoGrowTextarea(title);
  const fetchedTaskId = task?.id;
  const fetchedTitle = task?.title ?? "";
  const didSaveFail = useSyncExternalStore(
    titleSaveQueue.subscribe,
    () => titleSaveQueue.get(taskId, ownerId)?.state === "failed",
    () => false,
  );

  // Show the server's title unless the field holds unsaved or still-saving
  // text. While the field is focused it belongs to the person editing it:
  // replacing its text would move their cursor and selection mid-edit, so the
  // server's title waits until blur.
  const syncFromServer = useCallback(
    (blurred = false) => {
      const currentTask = taskRef.current;
      const queued = currentTask
        ? titleSaveQueue.get(currentTask.id, ownerIdRef.current)
        : null;
      if (
        pendingTitleRef.current === null &&
        (!queued || queued.state === "failed") &&
        (blurred || document.activeElement !== textareaRef.current)
      )
        setTitle(currentTask?.title ?? "");
    },
    [textareaRef],
  );

  useEffect(() => {
    acknowledgedTitleRef.current = fetchedTitle;
    syncFromServer();
  }, [didSaveFail, fetchedTaskId, fetchedTitle, syncFromServer]);

  useEffect(() => titleSaveQueue.show(taskId), [taskId]);

  // An editor without the draft of a failed save shows the stored title, so
  // the failed one is dropped rather than warned about on every tab close.
  useEffect(() => {
    if (didSaveFail && pendingTitleRef.current === null)
      titleSaveQueue.discard(taskId);
  }, [didSaveFail, taskId]);

  const commitTitle = useCallback(() => {
    const draft = pendingTitleRef.current;
    const currentTask = taskRef.current;
    if (draft === null || !currentTask) return;
    // A paused queue takes nothing, so the editor keeps the draft.
    if (titleSaveQueue.isPaused(ownerIdRef.current)) return;
    pendingTitleRef.current = null;

    const queued = titleSaveQueue.get(currentTask.id, ownerIdRef.current);
    const lastTitle =
      queued && queued.state !== "failed"
        ? queued.value
        : acknowledgedTitleRef.current;
    if (draft === lastTitle) {
      // Typing the stored title back also gives up a failed one.
      titleSaveQueue.discard(currentTask.id);
      return;
    }

    const save = async (value: string) => {
      try {
        await updateTaskRef.current({ ...currentTask, title: value });
        if (taskRef.current?.id === currentTask.id)
          acknowledgedTitleRef.current = value;
      } catch (error) {
        toast.error(tRef.current("tasks:detail.editor.saveFailed"));
        // Only restore this editor's draft if it still shows the same task.
        if (
          taskRef.current?.id === currentTask.id &&
          titleSaveQueue.get(currentTask.id, ownerIdRef.current)?.value ===
            value
        )
          pendingTitleRef.current ??= value;
        throw error;
      }
    };
    titleSaveQueue.schedule(currentTask.id, draft, save, ownerIdRef.current);
  }, []);

  useEffect(() => {
    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      const currentTask = taskRef.current;
      if (!currentTask) return;
      const pending = pendingTitleRef.current;
      const queued = titleSaveQueue.get(currentTask.id, ownerIdRef.current);
      if (
        (pending !== null && pending !== acknowledgedTitleRef.current) ||
        (queued && queued.state !== "failed")
      )
        event.preventDefault();
    };
    window.addEventListener("beforeunload", warnIfUnsaved);
    return () => window.removeEventListener("beforeunload", warnIfUnsaved);
  }, []);

  // Closing or switching tasks doesn't always fire blur, so save here too.
  useEffect(() => () => commitTitle(), [taskId, commitTitle]);

  return (
    <textarea
      name="title"
      value={title}
      data-task-action="title"
      ref={textareaRef}
      rows={1}
      placeholder={t("tasks:detail.titlePlaceholder")}
      readOnly={!canEdit}
      className={cn(
        "block h-auto w-full resize-none appearance-none overflow-hidden border-0 bg-transparent p-0 font-heading font-semibold text-2xl text-foreground leading-[1.25] tracking-[-0.02em] outline-none placeholder:text-foreground/45",
        size === "lg" && "sm:text-[1.75rem] sm:leading-[1.2]",
      )}
      onKeyDown={(e) => {
        // Titles are single-line; Enter commits instead of adding a break.
        if (e.key === "Enter" && !isComposing(e.nativeEvent)) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onChange={(e) => {
        const textarea = e.currentTarget;
        const value = stripLineBreaks(textarea.value);
        if (value !== textarea.value) {
          // Pasted line breaks: rewrite the text here so the caret stays where
          // it was instead of jumping to the end when React updates the value.
          const caret = stripLineBreaks(
            textarea.value.slice(0, textarea.selectionStart),
          ).length;
          textarea.value = value;
          textarea.setSelectionRange(caret, caret);
        }
        setTitle(value);
        pendingTitleRef.current = value;
      }}
      onBlur={() => {
        commitTitle();
        syncFromServer(true);
      }}
    />
  );
}
