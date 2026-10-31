CREATE TYPE "public"."activity_actor_type" AS ENUM('user', 'system');--> statement-breakpoint
CREATE TYPE "public"."document_kind" AS ENUM('file', 'link');--> statement-breakpoint
CREATE TYPE "public"."document_status" AS ENUM('pending', 'available');--> statement-breakpoint
CREATE TABLE "activity_events" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "activity_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"organization_id" integer NOT NULL,
	"record_type" "record_type" NOT NULL,
	"record_id" integer NOT NULL,
	"actor_type" "activity_actor_type" NOT NULL,
	"actor_user_id" integer,
	"action" text NOT NULL,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"document_name" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" integer PRIMARY KEY NOT NULL,
	"organization_id" integer NOT NULL,
	"target_record_id" integer NOT NULL,
	"kind" "document_kind" NOT NULL,
	"status" "document_status" NOT NULL,
	"name" text NOT NULL,
	"url" text,
	"size_bytes" bigint,
	"content_type" text,
	"created_by_user_id" integer NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_available_iff_confirmed" CHECK (("documents"."status" = 'available') = ("documents"."confirmed_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_record_fk" FOREIGN KEY ("organization_id","id") REFERENCES "public"."records"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_target_record_fk" FOREIGN KEY ("organization_id","target_record_id") REFERENCES "public"."records"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_events_subject_idx" ON "activity_events" USING btree ("organization_id","record_type","record_id","at");--> statement-breakpoint
CREATE INDEX "documents_organization_id_target_record_id_idx" ON "documents" USING btree ("organization_id","target_record_id");