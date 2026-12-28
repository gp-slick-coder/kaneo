// Compile-time checks for EventMap, verified by `pnpm typecheck`. Never
// imported at runtime; an unused @ts-expect-error fails the type check.
import { publishEvent, subscribeToEvent } from ".";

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
  void publishEvent("task.status_changed", {
    projectId: "p",
    taskId: "t",
    userId: null,
    title: "Task",
    // @ts-expect-error a status change always has its old status
    oldStatus: undefined,
    newStatus: "done",
    type: "status_changed",
  });
  void publishEvent("task.title_changed", {
    projectId: "p",
    taskId: "t",
    userId: null,
    title: "Task",
    // @ts-expect-error a title change always has its old title
    oldTitle: undefined,
    newTitle: "Task",
    type: "title_changed",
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

  // Subscribers receive the listed payload plus the initiator.
  void subscribeToEvent("project.updated", async (data) => {
    const projectId: string = data.projectId;
    const initiatorId: string | undefined = data.initiatorId;
    // @ts-expect-error a field the event doesn't send is rejected
    void data.taskId;
    void [projectId, initiatorId];
  });
  // @ts-expect-error a handler can't require a field publishers leave out
  void subscribeToEvent("task.updated", async (data: { title: string }) => {
    void data;
  });
  void subscribeToEvent("task.updatd", async (data) => {
    // @ts-expect-error a misspelled event name has no payload to read
    void data.taskId;
  });
  // A name the compiler can't narrow hands over an unchecked payload.
  void subscribeToEvent(name, async (data: unknown) => {
    void data;
  });
}
