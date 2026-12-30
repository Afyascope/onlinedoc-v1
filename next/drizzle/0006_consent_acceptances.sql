CREATE TABLE "consent_acceptances" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"document_id" text NOT NULL,
	"document_version" text NOT NULL,
	"locale" text NOT NULL,
	"content_hash" text NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'accepted' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_optional_consents" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"permission" text NOT NULL,
	"granted" boolean DEFAULT false NOT NULL,
	"granted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consent_acceptances" ADD CONSTRAINT "consent_acceptances_patient_id_user_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_optional_consents" ADD CONSTRAINT "patient_optional_consents_patient_id_user_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "consent_acceptances_patient_document_version_idx" ON "consent_acceptances" USING btree ("patient_id","document_id","document_version");--> statement-breakpoint
CREATE INDEX "consent_acceptances_patient_idx" ON "consent_acceptances" USING btree ("patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_optional_consents_patient_permission_idx" ON "patient_optional_consents" USING btree ("patient_id","permission");--> statement-breakpoint
CREATE INDEX "patient_optional_consents_patient_idx" ON "patient_optional_consents" USING btree ("patient_id");