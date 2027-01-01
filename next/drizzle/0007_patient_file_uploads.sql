CREATE TABLE "patient_file_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"object_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"status" text DEFAULT 'uploading' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "patient_file_uploads_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
ALTER TABLE "patient_file_uploads" ADD CONSTRAINT "patient_file_uploads_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "patient_file_uploads_owner_status_idx" ON "patient_file_uploads" USING btree ("owner_id","status");--> statement-breakpoint
CREATE INDEX "patient_file_uploads_expiry_idx" ON "patient_file_uploads" USING btree ("expires_at");