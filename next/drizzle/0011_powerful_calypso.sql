CREATE TABLE "medical_history_allergies" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"category" text NOT NULL,
	"allergen" text NOT NULL,
	"reaction" text NOT NULL,
	"severity" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_history_conditions" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"condition_name" text NOT NULL,
	"diagnosed_on" date,
	"diagnosed_year" integer,
	"status" text NOT NULL,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_history_family" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"condition" text NOT NULL,
	"relationship" text NOT NULL,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_history_hospitalisations" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"reason" text NOT NULL,
	"facility" text,
	"admission_date" date,
	"approximate_year" integer,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_history_medications" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"medication_name" text NOT NULL,
	"strength" text,
	"dose" text,
	"route" text,
	"frequency" text,
	"reason" text,
	"start_date" date,
	"currently_taking" boolean DEFAULT true NOT NULL,
	"obtained_outside_onlinedoc" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_history_surgeries" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"procedure" text NOT NULL,
	"procedure_date" date,
	"approximate_year" integer,
	"facility" text,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_medical_histories" (
	"patient_id" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"conditions_review" text DEFAULT 'unanswered' NOT NULL,
	"allergies_review" text DEFAULT 'unanswered' NOT NULL,
	"medications_review" text DEFAULT 'unanswered' NOT NULL,
	"reviewed_sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"lifestyle" jsonb DEFAULT '{"smokingStatus":"","alcoholUse":"","physicalActivity":"","other":""}'::jsonb NOT NULL,
	"reproductive_health" jsonb DEFAULT '{"relevant":null,"pregnancyStatus":"","gravidity":null,"parity":null,"menstrualHistory":"","details":""}'::jsonb NOT NULL,
	"other_chronic_concerns" text,
	"additional_information" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"last_updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "medical_history_allergies" ADD CONSTRAINT "medical_history_allergies_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_history_conditions" ADD CONSTRAINT "medical_history_conditions_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_history_family" ADD CONSTRAINT "medical_history_family_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_history_hospitalisations" ADD CONSTRAINT "medical_history_hospitalisations_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_history_medications" ADD CONSTRAINT "medical_history_medications_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_history_surgeries" ADD CONSTRAINT "medical_history_surgeries_patient_id_patient_medical_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_medical_histories"("patient_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_histories" ADD CONSTRAINT "patient_medical_histories_patient_id_user_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "medical_history_allergies_patient_idx" ON "medical_history_allergies" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "medical_history_conditions_patient_idx" ON "medical_history_conditions" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "medical_history_family_patient_idx" ON "medical_history_family" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "medical_history_hospitalisations_patient_idx" ON "medical_history_hospitalisations" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "medical_history_medications_patient_idx" ON "medical_history_medications" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "medical_history_surgeries_patient_idx" ON "medical_history_surgeries" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "patient_medical_histories_status_idx" ON "patient_medical_histories" USING btree ("status");