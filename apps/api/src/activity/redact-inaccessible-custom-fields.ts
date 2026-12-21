import { findAccessibleProjects } from "../project-access/find-accessible-projects";
import { readTaskChange } from "./task-change-activity";

function customFieldData(row: { type: string; eventData: unknown }) {
  const change = readTaskChange(row);
  return change?.type === "custom_field_changed" ? change.eventData : null;
}

/**
 * Hides the field name and values of custom field changes made while the task
 * was in a project the viewer can't see, e.g. before it moved into one they
 * can. Clients show these entries as "changed a custom field".
 */
export async function redactInaccessibleCustomFields<
  T extends { type: string; eventData: unknown },
>(viewerId: string, rows: T[]): Promise<T[]> {
  const referenced = [
    ...new Set(
      rows.flatMap((row) => {
        const projectId = customFieldData(row)?.projectId;
        return typeof projectId === "string" ? [projectId] : [];
      }),
    ),
  ];
  if (referenced.length === 0) return rows;
  const visible = await findAccessibleProjects(viewerId, referenced);
  if (visible.size === referenced.length) return rows;

  return rows.map((row) => {
    const data = customFieldData(row);
    if (typeof data?.projectId !== "string" || visible.has(data.projectId))
      return row;
    return {
      ...row,
      eventData: { ...data, fieldName: null, oldValue: null, newValue: null },
    };
  });
}
