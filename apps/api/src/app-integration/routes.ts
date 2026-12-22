import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../openapi";
import appConnectionRoutes from "./connections/routes";
import { getConnectionInfo } from "./oauth/connection-info";
import { appConnectionSchema } from "./oauth/schemas";
import { requireAppGrant } from "./require-app-grant";
import { APP_WEBHOOK_EVENTS } from "./webhooks/events";
import {
  createAppWebhook,
  deleteAppWebhook,
  listAppWebhookDeliveries,
  listAppWebhooks,
} from "./webhooks/subscriptions";

const tag = "OAuth apps";
const appTokenOnly = errorResponse(
  "Only OAuth app tokens can use this endpoint",
);

const subscriptionSchema = z
  .object({
    id: z.string(),
    url: z.string(),
    events: z.array(z.enum(APP_WEBHOOK_EVENTS)),
    workspaceId: z.string(),
    createdAt: responseTimestamp,
  })
  .openapi("AppWebhookSubscription");

const createdSubscriptionSchema = subscriptionSchema
  .extend({
    secret: z.string().openapi({
      description:
        "Signing secret, returned only here. Verify X-Kaneo-Signature (t=<unix seconds>,v1=<hex HMAC-SHA256 of `<t>.<raw body>`>) with it.",
    }),
  })
  .openapi("CreatedAppWebhookSubscription");

const deliverySchema = z
  .object({
    id: z.string(),
    event: z.enum(APP_WEBHOOK_EVENTS),
    state: z.enum(["pending", "succeeded", "failed"]),
    attempts: z.number(),
    statusCode: z.number().nullable(),
    errorCode: z.string().nullable(),
    createdAt: responseTimestamp,
    lastAttemptAt: nullableResponseTimestamp,
    nextAttemptAt: responseTimestamp,
  })
  .openapi("AppWebhookDelivery");

const idParam = z.object({ id: z.string().min(1).max(128) });

const getConnectionRoute = createRoute({
  method: "get",
  operationId: "getOAuthAppConnection",
  path: "/oauth/connection",
  tags: [tag],
  summary: "Get app connection",
  description:
    "The user, workspace and scopes an OAuth app token acts with. Only for OAuth app tokens.",
  responses: {
    200: jsonResponse("Connection", appConnectionSchema),
    403: appTokenOnly,
  },
});

const createWebhookRoute = createRoute({
  method: "post",
  operationId: "createAppWebhook",
  path: "/app-webhook",
  tags: [tag],
  summary: "Create app webhook",
  description:
    "Subscribe a URL to task events in the whole workspace of the app's connection, including projects created later, limited to projects its user can see. Independent of project webhooks. Deliveries carry X-Kaneo-Delivery, X-Kaneo-Event, X-Kaneo-Timestamp and X-Kaneo-Signature, and failed ones (network errors, timeouts, 408, 429, 5xx) are retried with backoff for about 21 hours. Revoking the app's tokens deletes its subscriptions. Requires the webhooks:write scope; at most 10 per connection.",
  request: {
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z.object({
            url: z.string().url().max(2048),
            events: z.array(z.enum(APP_WEBHOOK_EVENTS)).min(1),
          }),
        },
      },
    },
  },
  responses: {
    201: jsonResponse(
      "Subscription with its signing secret",
      createdSubscriptionSchema,
    ),
    400: errorResponse("Invalid or non-public URL"),
    403: appTokenOnly,
    409: errorResponse("Subscription limit reached"),
  },
});

const listWebhooksRoute = createRoute({
  method: "get",
  operationId: "listAppWebhooks",
  path: "/app-webhook",
  tags: [tag],
  summary: "List app webhooks",
  description: "The webhook subscriptions of the calling app connection.",
  responses: {
    200: jsonResponse("Subscriptions", z.array(subscriptionSchema)),
    403: appTokenOnly,
  },
});

const deleteWebhookRoute = createRoute({
  method: "delete",
  operationId: "deleteAppWebhook",
  path: "/app-webhook/{id}",
  tags: [tag],
  summary: "Delete app webhook",
  description: "Delete a subscription and its delivery log.",
  request: { params: idParam },
  responses: {
    204: { description: "Deleted" },
    403: appTokenOnly,
    404: errorResponse("Subscription not found"),
  },
});

const listDeliveriesRoute = createRoute({
  method: "get",
  operationId: "listAppWebhookDeliveries",
  path: "/app-webhook/{id}/deliveries",
  tags: [tag],
  summary: "List app webhook deliveries",
  description:
    "The newest 100 deliveries of a subscription, newest first, with their state, attempts and last HTTP status.",
  request: { params: idParam },
  responses: {
    200: jsonResponse("Deliveries", z.array(deliverySchema)),
    403: appTokenOnly,
    404: errorResponse("Subscription not found"),
  },
});

const appIntegrationRoutes = apiRouter()
  .openapi(getConnectionRoute, async (c) => {
    const grant = requireAppGrant(c);
    const connection = await getConnectionInfo(grant);
    if (!connection) throw new Error("Connection user or workspace missing");
    return c.json(
      { ...connection, client: { id: grant.clientId, name: grant.clientName } },
      200,
    );
  })
  .openapi(createWebhookRoute, async (c) =>
    c.json(
      await createAppWebhook(requireAppGrant(c), c.req.valid("json")),
      201,
    ),
  )
  .openapi(listWebhooksRoute, async (c) =>
    c.json(await listAppWebhooks(requireAppGrant(c)), 200),
  )
  .openapi(deleteWebhookRoute, async (c) => {
    await deleteAppWebhook(requireAppGrant(c), c.req.valid("param").id);
    return c.body(null, 204);
  })
  .openapi(listDeliveriesRoute, async (c) =>
    c.json(
      await listAppWebhookDeliveries(
        requireAppGrant(c),
        c.req.valid("param").id,
      ),
      200,
    ),
  )
  .route("/", appConnectionRoutes);

export default appIntegrationRoutes;
