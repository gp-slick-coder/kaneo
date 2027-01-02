import { asc, inArray } from "drizzle-orm";
import type db from "../../database";
import { projectTable } from "../../database/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The lock claimTaskNumber takes, without claiming a number, so positions are
// allocated one at a time. Take it before locking any task of the project:
// creates and reorders lock the project first.
export async function lockProjectPositions(
  tx: Pick<Transaction, "select">,
  projectIds: string[],
) {
  await tx
    .select({ id: projectTable.id })
    .from(projectTable)
    .where(inArray(projectTable.id, projectIds))
    .orderBy(asc(projectTable.id))
    .for("no key update");
}
