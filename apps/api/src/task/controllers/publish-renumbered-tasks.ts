import { publishEvent } from "../../events";

type RenumberedTask = {
  id: string;
  position: number | null;
  status: string;
  updatedAt: Date;
};

// Publish after commit and before the event of the task that took the top
// place, so open boards sort its card among the new positions.
export async function publishRenumberedTasks(
  projectId: string,
  userId: string | undefined,
  renumbered: RenumberedTask[] = [],
) {
  if (renumbered.length === 0) return;
  await publishEvent("tasks.reordered", {
    projectId,
    userId,
    tasks: renumbered.map(({ id, position, status, updatedAt }) => ({
      id,
      position,
      status,
      updatedAt: updatedAt.toISOString(),
    })),
  });
}
