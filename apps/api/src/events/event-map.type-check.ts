// Compile-time checks for EventMap, verified by `pnpm typecheck`. Never
// imported at runtime; an unused @ts-expect-error fails the type check.
import { publishEvent } from ".";

export function eventMapTypeChecks(name: string) {
  // @ts-expect-error a misspelled hint is rejected
  void publishEvent("project.updated", { projectId: "p", linkChanged: true });
  // @ts-expect-error projectId is required
  void publishEvent("project.updated", { linksChanged: true });
  // @ts-expect-error projectId must be a string
  void publishEvent("project.updated", { projectId: 1 });
  void publishEvent("project.updated", {
    projectId: "p",
    linksChanged: true,
    customFieldsChanged: true,
  });

  void publishEvent("task.updated", { projectId: "p", taskId: "t" });
  void publishEvent("task.updated", {
    projectId: "p",
    taskId: "t",
    // @ts-expect-error a misspelled hint is rejected
    titleChange: true,
  });
  // @ts-expect-error taskId is required
  void publishEvent("task.labels_updated", { projectId: "p" });
  void publishEvent("task.status_changed", {
    projectId: "p",
    taskId: "t",
    userId: null,
    title: "Task",
    oldStatus: "to-do",
    newStatus: "done",
    type: "status_changed",
  });
  void publishEvent("task.status_changed", {
    projectId: "p",
    taskId: "t",
    userId: null,
    title: "Task",
    // @ts-expect-error a misspelled field is rejected
    oldstatus: "to-do",
    newStatus: "done",
    type: "status_changed",
  });
  void publishEvent("comment.deleted", {
    projectId: "p",
    taskId: "t",
    userId: "u",
  });
  // @ts-expect-error notificationId is required
  void publishEvent("notification.created", { userId: "u" });
  // @ts-expect-error projects must be a list of project refs
  void publishEvent("subtask-parents.refresh", { projects: ["p"] });
  void publishEvent("workspace.labels_updated", { workspaceId: "w" });
  // @ts-expect-error a misspelled field is rejected
  void publishEvent("workspace.labels_updated", { workspaceID: "w" });

  // @ts-expect-error a misspelled event name is rejected
  void publishEvent("task.updatd", { projectId: "p", taskId: "t" });

  // A name the compiler can't narrow still accepts any payload.
  void publishEvent(name, 42);
}
