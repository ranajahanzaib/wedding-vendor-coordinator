CREATE TABLE "budget_category" (
	"record_id" text PRIMARY KEY NOT NULL,
	"allocation" integer NOT NULL,
	"contingency" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budget_category" ADD CONSTRAINT "budget_category_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;