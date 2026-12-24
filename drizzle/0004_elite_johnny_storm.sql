CREATE TABLE "audit_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"action" text NOT NULL,
	"actor_id" text
);
--> statement-breakpoint
CREATE TABLE "contract_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"vendor_id" text,
	"quote_id" text,
	"amount" integer,
	"status" text,
	"signed_date" text
);
--> statement-breakpoint
CREATE TABLE "event_location" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_detail" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"format" text NOT NULL,
	"document" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resource" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resource_assignment" (
	"activity_id" text NOT NULL,
	"resource_id" text NOT NULL,
	CONSTRAINT "resource_assignment_activity_id_resource_id_pk" PRIMARY KEY("activity_id","resource_id")
);
--> statement-breakpoint
CREATE TABLE "task_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"status" text,
	"responsible" text,
	"due_date" text,
	"vendor_id" text
);
--> statement-breakpoint
ALTER TABLE "audit_detail" ADD CONSTRAINT "audit_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_detail" ADD CONSTRAINT "audit_detail_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_detail" ADD CONSTRAINT "contract_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_detail" ADD CONSTRAINT "contract_detail_vendor_id_vendor_detail_record_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendor_detail"("record_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contract_detail" ADD CONSTRAINT "contract_detail_quote_id_quote_detail_record_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quote_detail"("record_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_location" ADD CONSTRAINT "event_location_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_detail" ADD CONSTRAINT "export_detail_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignment" ADD CONSTRAINT "resource_assignment_activity_id_activity_detail_record_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activity_detail"("record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignment" ADD CONSTRAINT "resource_assignment_resource_id_resource_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resource"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_detail" ADD CONSTRAINT "task_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_detail" ADD CONSTRAINT "task_detail_vendor_id_vendor_detail_record_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendor_detail"("record_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "location_event_name" ON "event_location" USING btree ("event_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "resource_event_name" ON "resource" USING btree ("event_id","name");