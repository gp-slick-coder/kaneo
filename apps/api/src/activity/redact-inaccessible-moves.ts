import { findAccessibleProjects } from "../project-access/find-accessible-projects";
import {
  readTaskChange,
  type TaskChangeEventData,
} from "./task-change-activity";

// The project keys are also listed in PROJECT_SCOPED_HISTORY, which search uses.
type MoveData = Partial<TaskChangeEventData["moved"]>;

function moveData(row: { type: string; eventData: unknown }) {
  const change = readTaskChange(row);
  return change?.type === "moved" ? change.eventData : null;
}

function redactHiddenProjects(data: MoveData, hidden: Set<string>) {
  return {
    ...(typeof data.fromProjectId === "string" && hidden.has(data.fromProjectId)
      ? { fromProjectId: null, fromProjectName: null }
      : {}),
    ...(typeof data.toProjectId === "string" && hidden.has(data.toProjectId)
      ? { toProjectId: null, toProjectName: null }
      : {}),
  };
}

export async function redactInaccessibleMoves<
  T extends { type: string; eventData: unknown },
>(viewerId: string, rows: T[]): Promise<T[]> {
  const projectIds = rows.flatMap((row) => {
    const data = moveData(row);
    return data
      ? [data.fromProjectId, data.toProjectId].filter(
          (id): id is string => typeof id === "string",
        )
      : [];
  });
  const referenced = [...new Set(projectIds)];
  if (referenced.length === 0) return rows;
  const visible = await findAccessibleProjects(viewerId, referenced);
  const hidden = new Set(referenced.filter((id) => !visible.has(id)));
  if (hidden.size === 0) return rows;

  return rows.map((row) => {
    const data = moveData(row);
    if (!data) return row;
    return {
      ...row,
      eventData: { ...data, ...redactHiddenProjects(data, hidden) },
    };
  });
}
