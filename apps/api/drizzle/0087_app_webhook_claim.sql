DROP INDEX "app_webhook_delivery_due_idx";--> statement-breakpoint
ALTER TABLE "app_webhook_delivery" ADD COLUMN "leased_until" timestamp;--> statement-breakpoint
CREATE INDEX "app_webhook_delivery_pending_idx" ON "app_webhook_delivery" USING btree ("subscription_id","next_attempt_at","id") WHERE "app_webhook_delivery"."state" = 'pending';--> statement-breakpoint
CREATE INDEX "app_webhook_delivery_finished_idx" ON "app_webhook_delivery" USING btree ("subscription_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "app_webhook_delivery"."state" <> 'pending';--> statement-breakpoint
CREATE INDEX "app_webhook_delivery_leased_idx" ON "app_webhook_delivery" USING btree ("leased_until") WHERE "app_webhook_delivery"."leased_until" is not null;