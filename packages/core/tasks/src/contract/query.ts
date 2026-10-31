import { z } from 'zod'

// The table-free surface of the tasks package: what the admin's browser bundle imports. Vocabulary and write
// rules live here once (ADR-0006); `task.ts` builds the table-bound door schemas from the same objects. This file
// imports only zod.

// The vocabularies. The pgEnums in @tc96/database have the same values (test/vocabulary.test.ts pins them).
export const taskTypes = ['call', 'email', 'meeting', 'follow_up', 'internal_activity', 'other'] as const
export const taskStatuses = ['pending', 'in_progress', 'completed', 'canceled'] as const
export const taskPriorities = ['low', 'medium', 'high', 'urgent'] as const
export const taskVisibilities = ['workspace', 'restricted'] as const
export const taskRecurrenceFrequencies = ['daily', 'weekdays', 'weekly', 'monthly', 'yearly'] as const

export type TaskType = (typeof taskTypes)[number]
export type TaskStatus = (typeof taskStatuses)[number]
export type TaskPriority = (typeof taskPriorities)[number]
export type TaskVisibility = (typeof taskVisibilities)[number]
export type TaskRecurrenceFrequency = (typeof taskRecurrenceFrequencies)[number]

// Only the creator changes these (AC-25, AC-26): the assignee and the visibility.
export const CREATOR_ONLY_FIELDS = ['assigneeUserId', 'visibility'] as const

// A point in time: a Date, or an ISO 8601 string with an offset (what JSON carries). Same rule as
// `instantSchema` in @tc96/shared, which this file may not import.
const instant = z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))])

// A Plate document is a list of objects; the table-bound contract narrows it to the full rich text schema.
const richTextShape = z.array(z.looseObject({}))

// What a client may set, one rule per field, with no default and no `optional`: the create input adds the
// defaults, and the update input makes every key optional. A nullable column keeps `.nullable()`, so `null` clears it.
export const taskFieldRules = {
  title: z.string().trim().min(1).max(200),
  body: richTextShape.nullable(),
  status: z.enum(taskStatuses),
  priority: z.enum(taskPriorities).nullable(),
  taskType: z.enum(taskTypes),
  assigneeUserId: z.number().int().positive().nullable(),
  startAt: instant.nullable(),
  endAt: instant.nullable(),
  isAllDay: z.boolean(),
  recurrenceFrequency: z.enum(taskRecurrenceFrequencies).nullable(),
  recurrenceInterval: z.number().int().min(1).nullable(),
  recurrenceUntil: instant.nullable(),
  reminderOffsetsMinutes: z.array(z.number().int().min(1)),
  dueAt: instant.nullable(),
  visibility: z.enum(taskVisibilities),
}

type TaskFieldKey = keyof typeof taskFieldRules

// Create: the title is the only required field; the rest take their default, or `null` for none.
export const createTaskShape = {
  title: taskFieldRules.title,
  body: taskFieldRules.body.optional(),
  status: taskFieldRules.status.default('pending'),
  priority: taskFieldRules.priority.default(null),
  taskType: taskFieldRules.taskType.default('other'),
  assigneeUserId: taskFieldRules.assigneeUserId.optional(),
  startAt: taskFieldRules.startAt.optional(),
  endAt: taskFieldRules.endAt.optional(),
  isAllDay: taskFieldRules.isAllDay.default(false),
  recurrenceFrequency: taskFieldRules.recurrenceFrequency.optional(),
  recurrenceInterval: taskFieldRules.recurrenceInterval.optional(),
  recurrenceUntil: taskFieldRules.recurrenceUntil.optional(),
  reminderOffsetsMinutes: taskFieldRules.reminderOffsetsMinutes.default([]),
  dueAt: taskFieldRules.dueAt.optional(),
  visibility: taskFieldRules.visibility.default('workspace'),
}

// Update: every key optional, `null` clears a nullable one; no default, so an absent key stays untouched.
export const updateTaskShape = {
  title: taskFieldRules.title.optional(),
  body: taskFieldRules.body.optional(),
  status: taskFieldRules.status.optional(),
  priority: taskFieldRules.priority.optional(),
  taskType: taskFieldRules.taskType.optional(),
  assigneeUserId: taskFieldRules.assigneeUserId.optional(),
  startAt: taskFieldRules.startAt.optional(),
  endAt: taskFieldRules.endAt.optional(),
  isAllDay: taskFieldRules.isAllDay.optional(),
  recurrenceFrequency: taskFieldRules.recurrenceFrequency.optional(),
  recurrenceInterval: taskFieldRules.recurrenceInterval.optional(),
  recurrenceUntil: taskFieldRules.recurrenceUntil.optional(),
  reminderOffsetsMinutes: taskFieldRules.reminderOffsetsMinutes.optional(),
  dueAt: taskFieldRules.dueAt.optional(),
  visibility: taskFieldRules.visibility.optional(),
} satisfies Record<TaskFieldKey, z.ZodType>

type WriteFields = {
  startAt?: Date | null
  endAt?: Date | null
  dueAt?: Date | null
  recurrenceFrequency?: string | null
  recurrenceInterval?: number | null
  recurrenceUntil?: Date | null
  reminderOffsetsMinutes?: number[]
}

// The rules that hold on whatever fields the write carries (AC-23): the end is not before the start, and the
// recurrence's end is not before its anchor (the start, else the deadline).
export function checkTaskDates(value: WriteFields, ctx: z.RefinementCtx): void {
  if (value.startAt && value.endAt && value.endAt < value.startAt) {
    ctx.addIssue({ code: 'custom', path: ['endAt'], message: 'The end cannot be before the start' })
  }
  const anchor = value.startAt ?? value.dueAt
  if (anchor && value.recurrenceUntil && value.recurrenceUntil < anchor) {
    ctx.addIssue({ code: 'custom', path: ['recurrenceUntil'], message: 'The recurrence cannot end before it starts' })
  }
}

// The rules that need the whole task, so they hold on a create (AC-23): a recurrence and reminders need a start
// or a deadline. An update is checked against the merged row by the repository, and by the table.
export function checkTaskAnchor(value: WriteFields, ctx: z.RefinementCtx): void {
  if (value.startAt || value.dueAt) return
  const recurs = value.recurrenceFrequency != null || value.recurrenceInterval != null || value.recurrenceUntil != null
  if (recurs) {
    ctx.addIssue({ code: 'custom', path: ['recurrenceFrequency'], message: 'A recurrence needs a start or a deadline' })
  }
  if (value.reminderOffsetsMinutes?.length) {
    ctx.addIssue({
      code: 'custom',
      path: ['reminderOffsetsMinutes'],
      message: 'Reminders need a start or a deadline',
    })
  }
}

export function checkCreateTask(value: WriteFields, ctx: z.RefinementCtx): void {
  checkTaskDates(value, ctx)
  checkTaskAnchor(value, ctx)
}

export const createTaskInput = z.object(createTaskShape).strict().superRefine(checkCreateTask)

// A PATCH body that carries nothing would make `set()` throw `No values to set` (DRZ-ZOD-06).
export const updateTaskInput = z
  .object(updateTaskShape)
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })
  .superRefine(checkTaskDates)

export const listTasksQuery = z.object({
  archived: z.enum(['exclude', 'only', 'all']).default('exclude'),
  tag: z.coerce.number().int().positive().optional(),
  status: z.enum(taskStatuses).optional(),
  q: z.string().trim().min(1).max(200).optional(),
  sort: z.enum(['dueAt', '-dueAt', 'createdAt', '-createdAt', 'title', '-title']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
})

export const taskParams = z.object({ id: z.coerce.number().int().positive() })

export const checklistItemFieldRules = { title: z.string().trim().min(1).max(200) }

export const checklistItemInput = z.object(checklistItemFieldRules).strict()

export const checklistItemPatchInput = z
  .object({ title: checklistItemFieldRules.title.optional(), completed: z.boolean().optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })

export const checklistItemParams = z.object({
  id: z.coerce.number().int().positive(),
  itemId: z.coerce.number().int().positive(),
})

export type CreateTaskInput = z.infer<typeof createTaskInput>
export type UpdateTaskInput = z.infer<typeof updateTaskInput>
export type ListTasksQuery = z.infer<typeof listTasksQuery>
export type TaskParams = z.infer<typeof taskParams>
export type ChecklistItemInput = z.infer<typeof checklistItemInput>
export type ChecklistItemPatchInput = z.infer<typeof checklistItemPatchInput>
export type ChecklistItemParams = z.infer<typeof checklistItemParams>
