CREATE TABLE "medical_history_files" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"object_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_type" text NOT NULL,
	"file_size" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "medical_history_files_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
ALTER TABLE "medical_history_files" ADD CONSTRAINT "medical_history_files_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "medical_history_files_patient_idx" ON "medical_history_files" USING btree ("patient_id");