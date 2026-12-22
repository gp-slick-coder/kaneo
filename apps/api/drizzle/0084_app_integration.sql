CREATE TABLE "app_webhook_delivery" (
	"id" text PRIMARY KEY NOT NULL,
	"subscription_id" text NOT NULL,
	"event" text NOT NULL,
	"payload" jsonb NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"status_code" integer,
	"error_code" text,
	"next_attempt_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"last_attempt_at" timestamp,
	"created_at" timestamp DEFAULT (statement_timestamp() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_webhook_subscription" (
	"id" text PRIMARY KEY NOT NULL,
	"grant_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"url" text NOT NULL,
	"events" text[] NOT NULL,
	"secret_salt" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_app_client" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"redirect_uris" jsonb NOT NULL,
	"secret_hash" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_app_grant" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"user_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"scopes" text[] NOT NULL,
	"rate_limit_window_start" timestamp,
	"rate_limit_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_app_token" (
	"id" text PRIMARY KEY NOT NULL,
	"grant_id" text NOT NULL,
	"kind" text NOT NULL,
	"token_hash" text NOT NULL,
	"parent_id" text,
	"expires_at" timestamp NOT NULL,
	"used_at" timestamp,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "oauth_app_token_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "app_webhook_delivery" ADD CONSTRAINT "app_webhook_delivery_subscription_id_app_webhook_subscription_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."app_webhook_subscription"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_webhook_subscription" ADD CONSTRAINT "app_webhook_subscription_grant_id_oauth_app_grant_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."oauth_app_grant"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_webhook_subscription" ADD CONSTRAINT "app_webhook_subscription_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_app_grant" ADD CONSTRAINT "oauth_app_grant_client_id_oauth_app_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."oauth_app_client"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_app_grant" ADD CONSTRAINT "oauth_app_grant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_app_grant" ADD CONSTRAINT "oauth_app_grant_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oauth_app_token" ADD CONSTRAINT "oauth_app_token_grant_id_oauth_app_grant_id_fk" FOREIGN KEY ("grant_id") REFERENCES "public"."oauth_app_grant"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "app_webhook_delivery_due_idx" ON "app_webhook_delivery" USING btree ("state","next_attempt_at");--> statement-breakpoint
CREATE INDEX "app_webhook_delivery_history_idx" ON "app_webhook_delivery" USING btree ("subscription_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "app_webhook_subscription_workspaceId_idx" ON "app_webhook_subscription" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "app_webhook_subscription_grantId_idx" ON "app_webhook_subscription" USING btree ("grant_id");--> statement-breakpoint
CREATE INDEX "oauth_app_client_createdAt_idx" ON "oauth_app_client" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "oauth_app_grant_clientId_idx" ON "oauth_app_grant" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauth_app_grant_userId_idx" ON "oauth_app_grant" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauth_app_grant_workspaceId_idx" ON "oauth_app_grant" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "oauth_app_token_grantId_idx" ON "oauth_app_token" USING btree ("grant_id");--> statement-breakpoint
CREATE INDEX "oauth_app_token_parentId_idx" ON "oauth_app_token" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "oauth_app_token_expiresAt_idx" ON "oauth_app_token" USING btree ("expires_at");