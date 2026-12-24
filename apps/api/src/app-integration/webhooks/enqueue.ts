import { createId } from "@paralleldrive/cuid2";
import { and, eq, sql } from "drizzle-orm";
import db, { schema } from "../../database";
import { projectAccessCondition } from "../../project-access/project-access-condition";
import {
  appWebhookDeliveryTable,
  appWebhookSubscriptionTable,
  oauthAppGrantTable,
} from "../schema";
import type {
  AppWebhookFacts,
  AppWebhookPayload,
  AppWebhookTask,
} from "./payload";

async function loadTask(taskId: string): Promise<AppWebhookTask | null> {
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

// Generic so the event type and its data stay paired.
function withTask<Facts extends AppWebhookFacts>(
  facts: Facts,
  task: AppWebhookTask,
): Facts {
  return { ...facts, data: { ...facts.data, task } };
}

// Lists the fields one by one: this body goes to external apps, and a spread
// would also send whatever else a caller's object carries. The input already
// pairs type and data, which TypeScript loses when they are taken apart.
function toPayload(
  { type, projectId, taskId, actorId, data }: AppWebhookFacts,
  delivery: Pick<AppWebhookPayload, "id" | "createdAt" | "workspaceId">,
) {
  const { id, createdAt, workspaceId } = delivery;
  return {
    id,
    type,
    createdAt,
    workspaceId,
    projectId,
    taskId,
    actorId,
    data,
  } as AppWebhookPayload;
}

/**
 * Queues one delivery per matching subscription. Only subscriptions whose
 * user is still a member, can see the project, and granted tasks:read get
 * the event; the workspace always comes from the project, not the event.
 */
export async function enqueueAppWebhookEvent(
  facts: AppWebhookFacts,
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

  const task =
    options.includeTask === false ? null : await loadTask(facts.taskId);
  const event = task ? withTask(facts, task) : facts;
  const createdAt = new Date().toISOString();
  await db.insert(appWebhookDeliveryTable).values(
    targets.map((target) => {
      const id = createId();
      return {
        id,
        subscriptionId: target.subscriptionId,
        event: event.type,
        payload: toPayload(event, {
          id,
          createdAt,
          workspaceId: target.workspaceId,
        }),
      };
    }),
  );
}
