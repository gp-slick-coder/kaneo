-- Builds before the old index is dropped. New history entries wait while it
-- builds: usually a few seconds, longer on installations with millions of entries.
CREATE INDEX "activity_task_created_at_idx" ON "activity" USING btree ("task_id","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);--> statement-breakpoint
DROP INDEX "activity_task_id_idx";
