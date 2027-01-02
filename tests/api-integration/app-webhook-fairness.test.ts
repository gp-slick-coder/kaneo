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
  MAX_IN_FLIGHT_PER_APP,
} from "../../apps/api/src/app-integration/webhooks/claim";
import { sendAppWebhookDelivery } from "../../apps/api/src/app-integration/webhooks/send";
import { startAppWebhookWorker } from "../../apps/api/src/app-integration/webhooks/worker";
import db from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import {
  bearer,
  connectApp,
  registerClient,
} from "./helpers/oauth-app/connect-app";
import { resetTestDatabase } from "./helpers/database";
import { createWorkspaceMember } from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";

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
      else if (req.url === "/broken") res.writeHead(500).end();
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

/**
 * One app per list of paths. Every path is a subscription of its own, made by
 * another member's connection to that app.
 */
async function createApps(...apps: string[][]) {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const members = [user as User];
  const result: string[][] = [];
  for (const paths of apps) {
    const client = await registerClient(app);
    const ids: string[] = [];
    for (const [index, path] of paths.entries()) {
      members[index] ??= (await addWorkspaceMember(workspace.id)) as User;
      const { tokens } = await connectApp(
        app,
        members[index],
        workspace.id,
        undefined,
        client,
      );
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
    result.push(ids);
  }
  return result;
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
  it("limits what one app has in flight across its connections", async () => {
    const [[first, second], [other]] = await createApps(
      ["/slow", "/slow"],
      ["/fast"],
    );
    await queue(first, 20, 60);
    await queue(second, 20, 60);

    // Claimed at the same time, as several API instances would.
    const claimed = await Promise.all(
      Array.from({ length: 10 }, claimedSubscription),
    );
    expect(claimed.filter(Boolean)).toHaveLength(MAX_IN_FLIGHT_PER_APP);

    await queue(other, 1, 10);
    expect(await claimedSubscription()).toBe(other);
    expect(await claimedSubscription()).toBeUndefined();
  });

  it("prefers an app with nothing in flight over an older backlog", async () => {
    const [[first, second], [other]] = await createApps(
      ["/slow", "/slow"],
      ["/fast"],
    );
    await queue(first, 2, 60);
    await queue(second, 2, 50);
    await queue(other, 2, 10);

    expect(await claimedSubscription()).toBe(first);
    expect(await claimedSubscription()).toBe(other);
    // Both apps are busy now, so the oldest is next again.
    expect(await claimedSubscription()).toBe(first);
  });

  it("frees the slot of an attempt that waits for its retry", async () => {
    const [[broken]] = await createApps(["/broken"]);
    await queue(broken, 8, 60);
    const jobs = [];
    for (let i = 0; i < MAX_IN_FLIGHT_PER_APP; i++)
      jobs.push(await claimAppWebhookDelivery());
    expect(await claimedSubscription()).toBeUndefined();

    for (const job of jobs) if (job) await sendAppWebhookDelivery(job);

    expect(await claimedSubscription()).toBe(broken);
  });

  it("delivers to another app while a slow one works through a backlog", async () => {
    const [[first, second], [fast]] = await createApps(
      ["/slow", "/slow"],
      ["/fast"],
    );
    await queue(first, 30, 60);
    await queue(second, 30, 60);
    const stop = startAppWebhookWorker();
    try {
      await vi.waitFor(() => expect(held).toHaveLength(MAX_IN_FLIGHT_PER_APP), {
        timeout: 5000,
      });

      // Far more than fit at once: finished sends make room for the next.
      await queue(fast, 40, 0);
      await vi.waitFor(() => expect(fastRequests).toBe(40), { timeout: 5000 });
      expect(held).toHaveLength(MAX_IN_FLIGHT_PER_APP);
    } finally {
      const stopped = stop();
      for (const response of held) response.writeHead(204).end();
      await stopped;
    }
  });
});
