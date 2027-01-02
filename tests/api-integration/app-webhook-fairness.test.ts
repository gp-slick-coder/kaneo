import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { User } from "better-auth/types";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { appWebhookDeliveryTable } from "../../apps/api/src/app-integration/schema";
import {
  claimAppWebhookDelivery,
  MAX_IN_FLIGHT_PER_SUBSCRIPTION,
} from "../../apps/api/src/app-integration/webhooks/claim";
import { startAppWebhookWorker } from "../../apps/api/src/app-integration/webhooks/worker";
import db from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { bearer, connectApp } from "./helpers/oauth-app/connect-app";
import { resetTestDatabase } from "./helpers/database";
import { createWorkspaceMember } from "./helpers/fixtures";

const { app } = createApp();

/** Requests to /slow stay open until the test answers them. */
const held: ServerResponse[] = [];
let fastRequests = 0;
let receiver: Server;
let receiverUrl = "";

beforeAll(async () => {
  process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS = "true";
  receiver = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      if (req.url === "/slow") held.push(res);
      else {
        fastRequests++;
        res.writeHead(204).end();
      }
    });
  });
  await new Promise<void>((resolve) =>
    receiver.listen(0, "127.0.0.1", resolve),
  );
  receiverUrl = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}`;
});

afterAll(async () => {
  delete process.env.KANEO_ALLOW_PRIVATE_WEBHOOK_DESTINATIONS;
  await new Promise((resolve) => receiver.close(resolve));
});

beforeEach(async () => {
  await resetTestDatabase();
  held.length = 0;
  fastRequests = 0;
});

async function createSubscriptions(...paths: string[]) {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const ids: string[] = [];
  for (const path of paths) {
    const { tokens } = await connectApp(app, user as User, workspace.id);
    const created = await app.request("/api/app-webhook", {
      method: "POST",
      headers: {
        ...bearer(tokens.access_token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: `${receiverUrl}${path}`,
        events: ["task.assigned"],
      }),
    });
    expect(created.status).toBe(201);
    ids.push(((await created.json()) as { id: string }).id);
  }
  return ids;
}

/** Due deliveries; a larger age puts them further ahead in the queue. */
async function queue(
  subscriptionId: string,
  count: number,
  ageSeconds: number,
) {
  await db.insert(appWebhookDeliveryTable).values(
    Array.from({ length: count }, () => ({
      subscriptionId,
      event: "task.assigned" as const,
      payload: {} as (typeof appWebhookDeliveryTable.$inferInsert)["payload"],
      nextAttemptAt: new Date(Date.now() - ageSeconds * 1000),
    })),
  );
}

const claimedSubscription = async () =>
  (await claimAppWebhookDelivery())?.delivery.subscriptionId;

describe("API integration: app webhook queue", () => {
  it("limits the deliveries of one subscription that are in flight", async () => {
    const [busy, other] = await createSubscriptions("/slow", "/fast");
    await queue(busy, 20, 60);

    // Claimed at the same time, as the parallel senders do.
    const claimed = await Promise.all(
      Array.from({ length: 10 }, claimedSubscription),
    );
    expect(claimed.filter(Boolean)).toHaveLength(
      MAX_IN_FLIGHT_PER_SUBSCRIPTION,
    );

    await queue(other, 1, 10);
    expect(await claimedSubscription()).toBe(other);
    expect(await claimedSubscription()).toBeUndefined();
  });

  it("prefers a subscription with nothing in flight over an older backlog", async () => {
    const [busy, other] = await createSubscriptions("/slow", "/fast");
    await queue(busy, 3, 60);
    await queue(other, 2, 10);

    expect(await claimedSubscription()).toBe(busy);
    expect(await claimedSubscription()).toBe(other);
    // Both are busy now, so the oldest is next again.
    expect(await claimedSubscription()).toBe(busy);
  });

  it("delivers to another app while a slow one works through a backlog", async () => {
    const [slow, fast] = await createSubscriptions("/slow", "/fast");
    await queue(slow, 60, 60);
    const stop = startAppWebhookWorker();
    try {
      await vi.waitFor(
        () => expect(held).toHaveLength(MAX_IN_FLIGHT_PER_SUBSCRIPTION),
        { timeout: 5000 },
      );

      await queue(fast, 1, 0);
      await vi.waitFor(() => expect(fastRequests).toBe(1), { timeout: 5000 });
      expect(held).toHaveLength(MAX_IN_FLIGHT_PER_SUBSCRIPTION);
    } finally {
      const stopped = stop();
      for (const response of held) response.writeHead(204).end();
      await stopped;
    }
  });
});
