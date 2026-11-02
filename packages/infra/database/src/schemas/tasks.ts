import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { z } from 'zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { records } from './records'
import { users } from './users'

// The vocabularies. `@tc96/tasks/contract/query` lists the same values `as const`; its test pins them to these.
export const taskType = pgEnum('task_type', ['call', 'email', 'meeting', 'follow_up', 'internal_activity', 'other'])
export const taskStatus = pgEnum('task_status', ['pending', 'in_progress', 'completed', 'canceled'])
export const taskPriority = pgEnum('task_priority', ['low', 'medium', 'high', 'urgent'])
export const taskVisibility = pgEnum('task_visibility', ['workspace', 'restricted'])
export const taskRecurrenceFrequency = pgEnum('task_recurrence_frequency', [
  'daily',
  'weekdays',
  'weekly',
  'monthly',
  'yearly',
])

// `integer[]` read back as a plain `number[]` on every driver: Bun SQL answers an array-like that is not an `Array`
// (so `z.array` rejects it), PGlite a plain one. The SQL type is the one `integer().array()` gives: no migration.
const integerArray = customType<{ data: number[]; driverData: ArrayLike<number> }>({
  dataType: () => 'integer[]',
  fromDriver: (value) => Array.from(value),
  // A plain array as a parameter reaches Bun SQL with no element type ("insufficient data left in message"):
  // the Postgres array literal is what `integer().array()` sent, and every driver parses it.
  toDriver: (value) => `{${value.join(',')}}` as unknown as ArrayLike<number>,
})

// A task is a record (ADR-0002): its id is the `records` row's id, and the composite FK keeps both in one
// workspace. A task is archived, never deleted: no delete door exists (AC-27).
export const tasks = pgTable(
  'tasks',
  {
    id: integer().primaryKey(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    title: text().notNull(),
    // A Plate document; the contract narrows it with the rich text schema.
    body: jsonb().$type<unknown[]>(),
    status: taskStatus().notNull().default('pending'),
    priority: taskPriority(),
    taskType: taskType().notNull().default('other'),
    assigneeUserId: integer().references(() => users.id),
    startAt: timestamp({ withTimezone: true }),
    endAt: timestamp({ withTimezone: true }),
    isAllDay: boolean().notNull().default(false),
    recurrenceFrequency: taskRecurrenceFrequency(),
    recurrenceInterval: integer(),
    recurrenceUntil: timestamp({ withTimezone: true }),
    reminderOffsetsMinutes: integerArray()
      .notNull()
      .default(sql`'{}'::integer[]`),
    dueAt: timestamp({ withTimezone: true }),
    completedAt: timestamp({ withTimezone: true }),
    archivedAt: timestamp({ withTimezone: true }),
    visibility: taskVisibility().notNull().default('workspace'),
    createdByUserId: integer()
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      name: 'tasks_record_fk',
      columns: [table.organizationId, table.id],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    // The target of the checklist items' composite FK.
    unique('tasks_id_organization_id_unique').on(table.id, table.organizationId),
    index('tasks_organization_id_status_idx').on(table.organizationId, table.status),
    index('tasks_assignee_user_id_idx').on(table.assigneeUserId),
    check(
      'tasks_completed_iff_completed_at',
      sql`(${table.status} = 'completed') = (${table.completedAt} is not null)`,
    ),
    check(
      'tasks_end_not_before_start',
      sql`${table.endAt} is null or ${table.startAt} is null or ${table.endAt} >= ${table.startAt}`,
    ),
    check(
      'tasks_recurrence_interval_positive',
      sql`${table.recurrenceInterval} is null or ${table.recurrenceInterval} >= 1`,
    ),
    check(
      'tasks_recurrence_has_anchor',
      sql`(${table.recurrenceFrequency} is null and ${table.recurrenceInterval} is null and ${table.recurrenceUntil} is null) or ${table.startAt} is not null or ${table.dueAt} is not null`,
    ),
    check(
      'tasks_recurrence_until_not_before_anchor',
      sql`${table.recurrenceUntil} is null or coalesce(${table.startAt}, ${table.dueAt}) is null or ${table.recurrenceUntil} >= coalesce(${table.startAt}, ${table.dueAt})`,
    ),
    check(
      'tasks_reminders_positive_with_anchor',
      sql`cardinality(${table.reminderOffsetsMinutes}) = 0 or (0 < all(${table.reminderOffsetsMinutes}) and (${table.startAt} is not null or ${table.dueAt} is not null))`,
    ),
  ],
)

// A task's checklist: items go with the task's row, and one by one through their own door. An item carries the
// workspace (ADR-0001 §2) and the composite FK keeps it in its task's workspace: the repository derives it from the
// task, a caller never sends it.
export const taskChecklistItems = pgTable(
  'task_checklist_items',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    taskId: integer().notNull(),
    title: text().notNull(),
    position: integer().notNull().default(0),
    completedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'task_checklist_items_task_fk',
      columns: [table.taskId, table.organizationId],
      foreignColumns: [tasks.id, tasks.organizationId],
    }).onDelete('cascade'),
    index('task_checklist_items_task_id_position_idx').on(table.taskId, table.position),
    check('task_checklist_items_position_not_negative', sql`${table.position} >= 0`),
  ],
)

// The tables as Zod, with no business rule: @tc96/tasks narrows these and adds the rules.
// drizzle-zod types a custom column as unknown: say what it holds.
const reminders = { reminderOffsetsMinutes: z.array(z.number()) }
export const taskSelectSchema = createSelectSchema(tasks, reminders)
export const taskInsertSchema = createInsertSchema(tasks, reminders)
export const taskUpdateSchema = createUpdateSchema(tasks, reminders)
export const taskChecklistItemSelectSchema = createSelectSchema(taskChecklistItems)
export const taskChecklistItemInsertSchema = createInsertSchema(taskChecklistItems)
export const taskChecklistItemUpdateSchema = createUpdateSchema(taskChecklistItems)
