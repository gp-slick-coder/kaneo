import type db from "../../database";
import { firstTaskPosition } from "./first-task-position";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// A task whose status changes goes to the top of its new column; otherwise it
// keeps its place and this returns nothing. Call with the project lock held.
export async function topPositionIfStatusChanges(
  tx: Transaction,
  projectId: string,
  currentStatus: string,
  target: { status: string; columnId: string | null },
) {
  if (target.status === currentStatus) return;
  return firstTaskPosition(tx, projectId, target.status, target.columnId);
}
