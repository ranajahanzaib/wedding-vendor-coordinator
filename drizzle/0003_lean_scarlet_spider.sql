CREATE TABLE "attachment" (
	"id" text PRIMARY KEY NOT NULL,
	"record_id" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"content" "bytea" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_record_id_event_record_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."event_record"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachment_record" ON "attachment" USING btree ("record_id");