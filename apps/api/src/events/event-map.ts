// Payloads of events whose shape the compiler checks. publishEvent() rejects
// a misspelled or missing field for every event listed here, and a literal
// event name that isn't listed. Only an event name the compiler can't narrow
// (a plain string) still accepts any payload. subscribeToEvent() hands its
// handler the same shape, so a subscriber can't read a field no publisher
// sends.
//
// Optional fields are ones some publishers leave out; subscribers must not
// rely on them.

type TaskRef = { projectId: string; taskId: string };

// Fields every single-task change in task-mutation-effects sends.
type TaskChange = TaskRef & {
  workspaceId?: string | null;
  userId: string | null | undefined;
  title: string;
  sourceIntegrationId?: string;
  type: string;
};

type LabelChange = {
  projectId: string;
  // A label row's task link is nullable in the schema.
  taskId: string | null;
  userId: string | null | undefined;
  type: string;
  // The label and task rows, for activity and integrations.
  label?: unknown;
  task?: unknown;
};

type CommentChange = TaskRef & {
  // Imports announce changed comments without an author.
  userId?: string | null;
  // The activity row is spread in; it may carry more fields.
  id?: string;
  content?: string | null;
};

type TaskRelationChange = TaskRef & {
  userId: string;
  sourceTaskId: string;
  targetTaskId: string;
  id?: string;
  relationType?: string;
};

type IntegrationChange = {
  projectId: string;
  userId: string;
  integrationType: string;
  integrationId: string;
  apiKeyId?: string;
};

type WorkspaceRef = { workspaceId: string };

export interface EventMap {
  "project.updated": {
    projectId: string;
    // Hints that tell clients which project data to refetch.
    linksChanged?: boolean;
    customFieldsChanged?: boolean;
  };
  "project.moved": {
    projectId: string;
    fromWorkspaceId: string;
    toWorkspaceId: string;
    userId: string;
  };
  "project.archive_changed": { projectId: string; workspaceId: string };
  "project_access.updated": {
    workspaceId: string;
    userId: string;
    projectIds?: string[];
  };
  "project_members.updated": { workspaceId: string; projectIds?: string[] };
  "column.finality_changed": {
    projectId: string;
    status: string;
    isFinal: boolean;
  };

  "task.created": TaskRef & {
    workspaceId?: string | null;
    userId: string;
    currentUserId?: string | null;
    title: string;
    // Integrations read these; publishers spread the created task row.
    description: string | null;
    priority: string | null;
    status: string;
    number: number | null;
    type: string;
    content: string | null;
    // Set by imports and integrations.
    source?: string;
    integrationId?: string;
    externalId?: string;
    actor?: string;
  };
  "task.updated": TaskRef & {
    userId?: string | null;
    title?: string;
    status?: string;
    // Hints for subscribers that refresh more than the task.
    titleChanged?: boolean;
    skipRecurrence?: boolean;
  };
  "task.deleted": TaskRef & {
    // Bulk deletes know it; single deletes pass whatever the task row has.
    workspaceId?: unknown;
    userId: string | null | undefined;
    title: string;
  };
  "task.moved": {
    taskId: string;
    type: string;
    workspaceId: string;
    userId: string;
    fromProjectId: string;
    fromProjectName: string;
    toProjectId: string;
    toProjectName: string;
    oldStatus: string;
    newStatus: string;
  };
  "task.status_changed": TaskChange & {
    oldStatus: string;
    newStatus: string;
    assigneeId?: string | null;
    skipSubtaskParentRefresh?: boolean;
    // Pairs this with the relation refresh of the same status-only write.
    statusChangeId?: string;
  };
  "task.priority_changed": TaskChange & {
    oldPriority: string | null | undefined;
    newPriority: string | null | undefined;
  };
  "task.title_changed": TaskChange & {
    oldTitle: string;
    newTitle: string;
  };
  "task.description_changed": TaskChange & {
    oldDescription: string | null | undefined;
    newDescription: string | null | undefined;
  };
  "task.due_date_changed": TaskChange & {
    oldDueDate: Date | null | undefined;
    newDueDate: Date | null | undefined;
    oldDueDateTimeZone?: string | null;
    newDueDateTimeZone?: string | null;
  };
  "task.assignee_changed": TaskChange & {
    oldAssignee: string | null | undefined;
    newAssignee: string | undefined;
    newAssigneeId: string | null | undefined;
  };
  "task.unassigned": TaskChange & {
    oldAssignee: string | null | undefined;
    newAssignee: string | undefined;
    newAssigneeId: string | null | undefined;
  };
  "task.custom_field_changed": TaskRef & {
    workspaceId: string | null;
    userId: string | null;
    title: string;
    fieldId: string;
    fieldName: string;
    fieldType: string;
    oldValue: string | null;
    newValue: string | null;
  };
  "task.bulk_unassigned": { projectId: string; userId: string };
  "tasks.reordered": {
    projectId: string;
    // Absent when a sync changed a status.
    userId?: string;
    tasks: Array<{
      id: string;
      position: number | null;
      status: string;
      updatedAt: string;
    }>;
  };

  "task.label_created": LabelChange;
  "task.label_assigned": LabelChange;
  "task.label_unassigned": LabelChange;
  "task.label_deleted": LabelChange;
  // No userId when nobody in Kaneo made the change, e.g. a sync.
  "task.labels_updated": TaskRef & { userId?: string };
  "workspace.labels_updated": WorkspaceRef;
  // The tasks carrying the label now show its new name.
  "workspace.label_renamed": WorkspaceRef & {
    labelId: string;
    userId: string | undefined;
  };

  "task-relation.created": TaskRelationChange;
  "task-relation.deleted": TaskRelationChange;
  // A task's relation responses embed its status; no endpoints change.
  "task-relation.refresh": {
    projectId: string;
    userId?: string;
    // Sent together, for a status-only write.
    taskId?: string;
    statusChangeId?: string;
  };
  "subtask-parents.refresh": { projects: { projectId: string }[] };
  "subtask-children.refresh": {
    children: { id: string; projectId: string }[];
  };

  "comment.created": CommentChange & {
    workspaceId: string;
    comment: string;
    // The created comment's activity row.
    id: string;
    content: string | null;
  };
  "comment.updated": CommentChange;
  "comment.deleted": CommentChange;

  "time-entry.created": {
    timeEntryId: string;
    taskId: string;
    userId: string;
    type: string;
    content: string;
    taskOwnerId?: string | null;
    taskTitle?: string;
  };

  "notification.created": { notificationId: string; userId: string };

  "workspace.created": WorkspaceRef & {
    workspaceName: string;
    ownerEmail: string;
    ownerId?: string;
  };
  "workspace.archived": WorkspaceRef;
  "workspace.restored": WorkspaceRef;
  "workspace.deleted": WorkspaceRef;
  "workspace_plugin.updated": WorkspaceRef & {
    pluginId: string;
    enabled: boolean;
  };

  "integration.created": IntegrationChange;
  "integration.updated": IntegrationChange;
  "integration.deleted": IntegrationChange;
  "integration.sync_rules_changed": {
    projectId: string;
    integrationId: string | undefined;
  };
  "integration.sync_labels_changed": {
    projectId: string;
    integrationId?: string;
  };

  "mcp.authorization_code_issued": {
    clientId: string;
    userId: string;
    redirectUri: string;
  };
}

export type EventName = keyof EventMap;

// What publishers pass for an event name. A name the compiler can't narrow
// (e.g. a loop over string[]) accepts any payload; an unlisted literal name
// accepts none, so a misspelled or new event must be added to EventMap.
export type PublishedEventData<K extends string> = string extends K
  ? unknown
  : K extends EventName
    ? EventMap[K]
    : never;

// What subscribers receive: publishEvent() adds the initiator from the
// request context to every object payload.
export type EventData<K extends EventName> = EventMap[K] & {
  initiatorId?: string;
};

// What subscribeToEvent() hands its handler for an event name. Like
// PublishedEventData, a name the compiler can't narrow gets an unchecked
// payload, and an unlisted literal name gets none.
export type SubscribedEventData<K extends string> = string extends K
  ? unknown
  : K extends EventName
    ? EventData<K>
    : never;
