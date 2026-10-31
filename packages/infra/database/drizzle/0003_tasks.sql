CREATE TYPE "public"."task_priority" AS ENUM('low', 'medium', 'high', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."task_recurrence_frequency" AS ENUM('daily', 'weekdays', 'weekly', 'monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('pending', 'in_progress', 'completed', 'canceled');--> statement-breakpoint
CREATE TYPE "public"."task_type" AS ENUM('call', 'email', 'meeting', 'follow_up', 'internal_activity', 'other');--> statement-breakpoint
CREATE TYPE "public"."task_visibility" AS ENUM('workspace', 'restricted');--> statement-breakpoint
CREATE TABLE "task_checklist_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "task_checklist_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"organization_id" integer NOT NULL,
	"task_id" integer NOT NULL,
	"title" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_checklist_items_position_not_negative" CHECK ("task_checklist_items"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" integer PRIMARY KEY NOT NULL,
	"organization_id" integer NOT NULL,
	"title" text NOT NULL,
	"body" jsonb,
	"status" "task_status" DEFAULT 'pending' NOT NULL,
	"priority" "task_priority",
	"task_type" "task_type" DEFAULT 'other' NOT NULL,
	"assignee_user_id" integer,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"is_all_day" boolean DEFAULT false NOT NULL,
	"recurrence_frequency" "task_recurrence_frequency",
	"recurrence_interval" integer,
	"recurrence_until" timestamp with time zone,
	"reminder_offsets_minutes" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"due_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"visibility" "task_visibility" DEFAULT 'workspace' NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_id_organization_id_unique" UNIQUE("id","organization_id"),
	CONSTRAINT "tasks_completed_iff_completed_at" CHECK (("tasks"."status" = 'completed') = ("tasks"."completed_at" is not null)),
	CONSTRAINT "tasks_end_not_before_start" CHECK ("tasks"."end_at" is null or "tasks"."start_at" is null or "tasks"."end_at" >= "tasks"."start_at"),
	CONSTRAINT "tasks_recurrence_interval_positive" CHECK ("tasks"."recurrence_interval" is null or "tasks"."recurrence_interval" >= 1),
	CONSTRAINT "tasks_recurrence_has_anchor" CHECK (("tasks"."recurrence_frequency" is null and "tasks"."recurrence_interval" is null and "tasks"."recurrence_until" is null) or "tasks"."start_at" is not null or "tasks"."due_at" is not null),
	CONSTRAINT "tasks_recurrence_until_not_before_anchor" CHECK ("tasks"."recurrence_until" is null or coalesce("tasks"."start_at", "tasks"."due_at") is null or "tasks"."recurrence_until" >= coalesce("tasks"."start_at", "tasks"."due_at")),
	CONSTRAINT "tasks_reminders_positive_with_anchor" CHECK (cardinality("tasks"."reminder_offsets_minutes") = 0 or (0 < all("tasks"."reminder_offsets_minutes") and ("tasks"."start_at" is not null or "tasks"."due_at" is not null)))
);
--> statement-breakpoint
ALTER TABLE "task_checklist_items" ADD CONSTRAINT "task_checklist_items_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_checklist_items" ADD CONSTRAINT "task_checklist_items_task_fk" FOREIGN KEY ("task_id","organization_id") REFERENCES "public"."tasks"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_user_id_users_id_fk" FOREIGN KEY ("assignee_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_record_fk" FOREIGN KEY ("organization_id","id") REFERENCES "public"."records"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_checklist_items_task_id_position_idx" ON "task_checklist_items" USING btree ("task_id","position");--> statement-breakpoint
CREATE INDEX "tasks_organization_id_status_idx" ON "tasks" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "tasks_assignee_user_id_idx" ON "tasks" USING btree ("assignee_user_id");