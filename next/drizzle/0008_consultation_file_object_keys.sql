ALTER TABLE "consultation_files" ALTER COLUMN "file_url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "consultation_files" ADD COLUMN "object_key" text;--> statement-breakpoint
ALTER TABLE "consultation_files" ADD CONSTRAINT "consultation_files_object_key_unique" UNIQUE("object_key");