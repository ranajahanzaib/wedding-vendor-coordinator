CREATE TABLE "activity_dependency" (
	"activity_id" text NOT NULL,
	"predecessor_id" text NOT NULL,
	"type" text NOT NULL,
	"lag" integer NOT NULL,
	CONSTRAINT "activity_dependency_activity_id_predecessor_id_pk" PRIMARY KEY("activity_id","predecessor_id")
);
--> statement-breakpoint
CREATE TABLE "activity_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"start" text NOT NULL,
	"minutes" integer NOT NULL,
	"vendor" text,
	"location" text,
	"locked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_category" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financial_entry" (
	"record_id" text PRIMARY KEY NOT NULL,
	"amount" integer NOT NULL,
	"status" text,
	"due_date" text,
	"category" text
);
--> statement-breakpoint
CREATE TABLE "quote_line_base" (
	"version_id" text NOT NULL,
	"line_id" text NOT NULL,
	"base_id" text NOT NULL,
	CONSTRAINT "quote_line_base_version_id_line_id_base_id_pk" PRIMARY KEY("version_id","line_id","base_id")
);
--> statement-breakpoint
CREATE TABLE "quote_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"vendor_id" text,
	"category" text,
	"status" text
);
--> statement-breakpoint
CREATE TABLE "quote_line" (
	"version_id" text NOT NULL,
	"line_id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"amount" integer NOT NULL,
	"quantity" integer,
	"optional" boolean,
	"selected" boolean,
	"unknown" boolean,
	"refundable" boolean,
	"rounding" text,
	"tiers" jsonb,
	CONSTRAINT "quote_line_version_id_line_id_pk" PRIMARY KEY("version_id","line_id")
);
--> statement-breakpoint
CREATE TABLE "quote_version" (
	"id" text PRIMARY KEY NOT NULL,
	"quote_id" text NOT NULL,
	"version" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scenario_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"adults" integer NOT NULL,
	"children" integer NOT NULL,
	"hours" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_contact" (
	"record_id" text PRIMARY KEY NOT NULL,
	"person" text,
	"email" text,
	"phone" text
);
--> statement-breakpoint
CREATE TABLE "vendor_detail" (
	"record_id" text PRIMARY KEY NOT NULL,
	"category_id" text,
	"name" text NOT NULL,
	"status" text,
	"website" text,
	"address" text
);
--> statement-breakpoint
ALTER TABLE "activity_dependency" ADD CONSTRAINT "activity_dependency_activity_id_activity_detail_record_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activity_detail"("record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_dependency" ADD CONSTRAINT "activity_dependency_predecessor_id_activity_detail_record_id_fk" FOREIGN KEY ("predecessor_id") REFERENCES "public"."activity_detail"("record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_detail" ADD CONSTRAINT "activity_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_category" ADD CONSTRAINT "vendor_category_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_entry" ADD CONSTRAINT "financial_entry_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_line_base" ADD CONSTRAINT "quote_line_base_version_id_quote_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."quote_version"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_detail" ADD CONSTRAINT "quote_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_detail" ADD CONSTRAINT "quote_detail_vendor_id_vendor_detail_record_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendor_detail"("record_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_line" ADD CONSTRAINT "quote_line_version_id_quote_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."quote_version"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_version" ADD CONSTRAINT "quote_version_quote_id_quote_detail_record_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quote_detail"("record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_detail" ADD CONSTRAINT "scenario_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_contact" ADD CONSTRAINT "vendor_contact_record_id_vendor_detail_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."vendor_detail"("record_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_detail" ADD CONSTRAINT "vendor_detail_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_detail" ADD CONSTRAINT "vendor_detail_category_id_vendor_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."vendor_category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "category_event_name" ON "vendor_category" USING btree ("event_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "quote_version_number" ON "quote_version" USING btree ("quote_id","version");