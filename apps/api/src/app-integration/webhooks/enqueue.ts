import { createId } from "@paralleldrive/cuid2";
import { and, eq, sql } from "drizzle-orm";
import db, { schema } from "../../database";
import { projectAccessCondition } from "../../project-access/project-access-condition";
import {
  appWebhookDeliveryTable,
  appWebhookSubscriptionTable,
  oauthAppGrantTable,
} from "../schema";
import type { AppWebhookEvent } from "./events";
import type { AppWebhookPayload } from "./payload";

type EventFacts = {
  type: AppWebhookEvent;
  projectId: string;
  taskId: string;
  actorId: string | null;
  data: AppWebhookPayload["data"];
};

async function loadTask(taskId: string) {
  const [task] = await db
    .select({
      id: schema.taskTable.id,
      number: schema.taskTable.number,
      title: schema.taskTable.title,
      status: schema.taskTable.status,
      assigneeId: schema.taskTable.userId,
    })
    .from(schema.taskTable)
    .where(eq(schema.taskTable.id, taskId))
    .limit(1);
  return task ?? null;
}

/**
 * Queues one delivery per matching subscription. Only subscriptions whose
 * user is still a member, can see the project, and granted tasks:read get
 * the event; the workspace always comes from the project, not the event.
 */
export async function enqueueAppWebhookEvent(
  facts: EventFacts,
  options: { includeTask?: boolean } = {},
) {
  const targets = await db
    .select({
      subscriptionId: appWebhookSubscriptionTable.id,
      workspaceId: appWebhookSubscriptionTable.workspaceId,
    })
    .from(appWebhookSubscriptionTable)
    .innerJoin(
      oauthAppGrantTable,
      eq(oauthAppGrantTable.id, appWebhookSubscriptionTable.grantId),
    )
    .innerJoin(
      schema.projectTable,
      eq(
        schema.projectTable.workspaceId,
        appWebhookSubscriptionTable.workspaceId,
      ),
    )
    .innerJoin(
      schema.workspaceUserTable,
      and(
        eq(
          schema.workspaceUserTable.workspaceId,
          appWebhookSubscriptionTable.workspaceId,
        ),
        eq(schema.workspaceUserTable.userId, oauthAppGrantTable.userId),
      ),
    )
    .where(
      and(
        eq(schema.projectTable.id, facts.projectId),
        sql`${facts.type} = ANY(${appWebhookSubscriptionTable.events})`,
        sql`'tasks:read' = ANY(${oauthAppGrantTable.scopes})`,
        projectAccessCondition(
          oauthAppGrantTable.userId,
          schema.projectTable.id,
        ),
      ),
    );
  if (targets.length === 0) return;

  const data = { ...facts.data };
  if (options.includeTask !== false) {
    const task = await loadTask(facts.taskId);
    if (task) data.task = task;
  }
  const createdAt = new Date().toISOString();
  await db.insert(appWebhookDeliveryTable).values(
    targets.map((target) => {
      const id = createId();
      return {
        id,
        subscriptionId: target.subscriptionId,
        event: facts.type,
        payload: {
          id,
          type: facts.type,
          createdAt,
          workspaceId: target.workspaceId,
          projectId: facts.projectId,
          taskId: facts.taskId,
          actorId: facts.actorId,
          data,
        } satisfies AppWebhookPayload,
      };
    }),
  );
}
