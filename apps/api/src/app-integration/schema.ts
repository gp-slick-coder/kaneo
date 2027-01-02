import { createId } from "@paralleldrive/cuid2";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { userTable, workspaceTable } from "../database/schema";
import type { AppWebhookEvent } from "./webhooks/events";
import type { AppWebhookPayload } from "./webhooks/payload";

// Tables for third-party apps that connect through OAuth and receive
// workspace-wide webhooks. Re-exported from database/schema.ts so drizzle-kit
// generates their migrations. That re-export makes this import cyclic, so
// the referenced tables are only read inside lazy callbacks.

const utcNow = sql`(now() AT TIME ZONE 'utc')`;

/** A registered OAuth client. A null secret hash marks a public client. */
export const oauthAppClientTable = pgTable(
  "oauth_app_client",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
    secretHash: text("secret_hash"),
    createdAt: timestamp("created_at", { mode: "date" })
      .default(utcNow)
      .notNull(),
  },
  (table) => [index("oauth_app_client_createdAt_idx").on(table.createdAt)],
);

/** One approved connection: a client acting as a user in one workspace. */
export const oauthAppGrantTable = pgTable(
  "oauth_app_grant",
  {
    id: text("id")
      .$defaultFn(() => createId())
      .primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthAppClientTable.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade" }),
    scopes: text("scopes").array().notNull(),
    // Fixed-window request counter shared by all of the grant's access
    // tokens (see oauth/rate-limit.ts).
    rateLimitWindowStart: timestamp("rate_limit_window_start", {
      mode: "date",
    }),
    rateLimitCount: integer("rate_limit_count").default(0).notNull(),
    createdAt: timestamp("created_at", { mode: "date" })
      .default(utcNow)
      .notNull(),
  },
  (table) => [
    index("oauth_app_grant_clientId_idx").on(table.clientId),
    index("oauth_app_grant_userId_idx").on(table.userId),
    index("oauth_app_grant_workspaceId_idx").on(table.workspaceId),
  ],
);

/**
 * Access and refresh tokens, stored as SHA-256 hashes. `parentId` names the
 * refresh token a pair was issued from, so a retried refresh can replace it.
 */
export const oauthAppTokenTable = pgTable(
  "oauth_app_token",
  {
    id: text("id")
      .$defaultFn(() => createId())
      .primaryKey(),
    grantId: text("grant_id")
      .notNull()
      .references(() => oauthAppGrantTable.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"access" | "refresh">().notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    parentId: text("parent_id"),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" })
      .default(utcNow)
      .notNull(),
  },
  (table) => [
    index("oauth_app_token_grantId_idx").on(table.grantId),
    index("oauth_app_token_parentId_idx").on(table.parentId),
    index("oauth_app_token_expiresAt_idx").on(table.expiresAt),
  ],
);

/**
 * A workspace-wide webhook an app created with its token. Deleting the grant
 * (token revocation, user removal) removes the subscription and its log.
 */
export const appWebhookSubscriptionTable = pgTable(
  "app_webhook_subscription",
  {
    id: text("id")
      .$defaultFn(() => createId())
      .primaryKey(),
    grantId: text("grant_id")
      .notNull()
      .references(() => oauthAppGrantTable.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    events: text("events").array().$type<AppWebhookEvent[]>().notNull(),
    // Random salt the signing secret is derived from (see signing-secret.ts).
    secretSalt: text("secret_salt").notNull(),
    createdAt: timestamp("created_at", { mode: "date" })
      .default(utcNow)
      .notNull(),
  },
  (table) => [
    index("app_webhook_subscription_workspaceId_idx").on(table.workspaceId),
    index("app_webhook_subscription_grantId_idx").on(table.grantId),
  ],
);

export const appWebhookDeliveryTable = pgTable(
  "app_webhook_delivery",
  {
    id: text("id")
      .$defaultFn(() => createId())
      .primaryKey(),
    subscriptionId: text("subscription_id")
      .notNull()
      .references(() => appWebhookSubscriptionTable.id, {
        onDelete: "cascade",
      }),
    event: text("event").$type<AppWebhookEvent>().notNull(),
    payload: jsonb("payload").$type<AppWebhookPayload>().notNull(),
    state: text("state")
      .$type<"pending" | "succeeded" | "failed">()
      .default("pending")
      .notNull(),
    attempts: integer("attempts").default(0).notNull(),
    statusCode: integer("status_code"),
    errorCode: text("error_code"),
    nextAttemptAt: timestamp("next_attempt_at", { mode: "date" })
      .default(utcNow)
      .notNull(),
    lastAttemptAt: timestamp("last_attempt_at", { mode: "date" }),
    // Set while an attempt is being sent; a lost worker's lease just runs out.
    leasedUntil: timestamp("leased_until", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" })
      .default(sql`(statement_timestamp() AT TIME ZONE 'utc')`)
      .notNull(),
  },
  (table) => [
    // The claim reads the next due delivery of each subscription and the
    // running attempts, neither of which may grow with the backlog.
    index("app_webhook_delivery_pending_idx")
      .on(table.subscriptionId, table.nextAttemptAt, table.id)
      .where(sql`${table.state} = 'pending'`),
    // Pruning after each send reads the finished ones past the backlog.
    index("app_webhook_delivery_finished_idx")
      .on(table.subscriptionId, table.createdAt.desc(), table.id.desc())
      .where(sql`${table.state} <> 'pending'`),
    index("app_webhook_delivery_leased_idx")
      .on(table.leasedUntil)
      .where(sql`${table.leasedUntil} is not null`),
    index("app_webhook_delivery_history_idx").on(
      table.subscriptionId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);
