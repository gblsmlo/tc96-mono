import type { TaskResponse } from '@tc96/tasks/contract'
import {
  CREATOR_ONLY_FIELDS,
  createTaskInput,
  type CreateTaskInput,
  type TaskPriority,
  type TaskRecurrenceFrequency,
  type TaskStatus,
  type TaskType,
  type TaskVisibility,
  type UpdateTaskInput,
} from '@tc96/tasks/contract/query'
import type { FieldErrors, Resolver } from 'react-hook-form'
import { type TaskFormField, validationMessage } from '../config/messages'

/**
 * What the task form holds while the user types: text for every control, so a half-typed date or a reminder list is
 * never lost. `''` is "none" for the optional pickers. `toTaskCandidate` turns it into what the contract's write
 * input reads, and the contract decides what is valid (ADR-0006).
 */
export type TaskFormValues = {
  title: string
  description: string
  taskType: TaskType
  status: TaskStatus
  priority: TaskPriority | ''
  assigneeUserId: string
  visibility: TaskVisibility
  isAllDay: boolean
  startAt: string
  endAt: string
  dueAt: string
  recurrenceFrequency: TaskRecurrenceFrequency | ''
  recurrenceInterval: string
  recurrenceUntil: string
  reminders: string
}

export const DEFAULT_TASK_FORM_VALUES: TaskFormValues = {
  title: '',
  description: '',
  taskType: 'other',
  status: 'pending',
  priority: '',
  assigneeUserId: '',
  visibility: 'workspace',
  isAllDay: false,
  startAt: '',
  endAt: '',
  dueAt: '',
  recurrenceFrequency: '',
  recurrenceInterval: '',
  recurrenceUntil: '',
  reminders: '',
}

const pad = (value: number) => String(value).padStart(2, '0')

/** A stored instant as the value of a `date` (all day) or `datetime-local` input, in the browser's time zone. */
export function toDateInput(value: Date | string | null, allDay: boolean): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return allDay ? day : `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** An input's text as an instant: a bare date is the start of that day, local time. Empty is `null`. */
export function fromDateInput(text: string, allDay: boolean): Date | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  return new Date(allDay && !trimmed.includes('T') ? `${trimmed}T00:00` : trimmed)
}

/** The same moment written for the other mode, when the all-day switch flips. Text that is not a date stays as typed. */
export function reformatDateInput(text: string, toAllDay: boolean): string {
  const date = fromDateInput(text, !toAllDay)
  return date && !Number.isNaN(date.getTime()) ? toDateInput(date, toAllDay) : text
}

/** `15, 60` → `[15, 60]`; anything that is not a whole number stays `NaN`, which the contract rejects. */
export function parseReminders(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number)
}

type RichTextNode = { text?: unknown; children?: unknown }

const nodeText = (node: RichTextNode): string => {
  if (typeof node.text === 'string') return node.text
  return Array.isArray(node.children) ? node.children.map((child) => nodeText(child as RichTextNode)).join('') : ''
}

/** The description as plain text, one paragraph per line. */
export const richTextToText = (body: TaskResponse['body']): string => (body ?? []).map(nodeText).join('\n')

/** Plain text as paragraphs; blank text is no description. */
export function textToRichText(text: string): { type: string; children: { text: string }[] }[] | null {
  if (!text.trim()) return null
  return text.split('\n').map((line) => ({ type: 'p', children: [{ text: line }] }))
}

export function toFormValues(task: TaskResponse): TaskFormValues {
  return {
    title: task.title,
    description: richTextToText(task.body),
    taskType: task.taskType,
    status: task.status,
    priority: task.priority ?? '',
    assigneeUserId: task.assigneeUserId?.toString() ?? '',
    visibility: task.visibility,
    isAllDay: task.isAllDay,
    startAt: toDateInput(task.startAt, task.isAllDay),
    endAt: toDateInput(task.endAt, task.isAllDay),
    dueAt: toDateInput(task.dueAt, false),
    recurrenceFrequency: task.recurrenceFrequency ?? '',
    recurrenceInterval: task.recurrenceInterval?.toString() ?? '',
    recurrenceUntil: toDateInput(task.recurrenceUntil, true),
    reminders: task.reminderOffsetsMinutes.join(', '),
  }
}

/**
 * The form as the contract's write input reads it. A recurrence with a frequency and no interval repeats every 1;
 * no frequency means no interval and no end.
 */
export function toTaskCandidate(values: TaskFormValues) {
  const frequency = values.recurrenceFrequency || null
  return {
    title: values.title,
    body: textToRichText(values.description),
    status: values.status,
    priority: values.priority || null,
    taskType: values.taskType,
    assigneeUserId: values.assigneeUserId ? Number(values.assigneeUserId) : null,
    visibility: values.visibility,
    isAllDay: values.isAllDay,
    startAt: fromDateInput(values.startAt, values.isAllDay),
    endAt: fromDateInput(values.endAt, values.isAllDay),
    dueAt: fromDateInput(values.dueAt, false),
    recurrenceFrequency: frequency,
    recurrenceInterval: frequency ? (values.recurrenceInterval.trim() ? Number(values.recurrenceInterval) : 1) : null,
    recurrenceUntil: frequency ? fromDateInput(values.recurrenceUntil, true) : null,
    reminderOffsetsMinutes: parseReminders(values.reminders),
  }
}

/** The create input for the form, or throws a `ZodError`: the resolver has already accepted it. */
export const toCreateInput = (values: TaskFormValues): CreateTaskInput => createTaskInput.parse(toTaskCandidate(values))

/**
 * Only what the user changed, as a PATCH body. The comparison runs on the contract's own reading of both sides, so a
 * description or a date that was only reformatted is not sent. The creator's fields are never sent by anyone else
 * (AC-25, AC-26): the api would answer 403.
 */
export function changedFields(initial: TaskFormValues, current: TaskFormValues, isCreator: boolean): UpdateTaskInput {
  const before = toTaskCandidate(initial)
  const after = toTaskCandidate(current)
  const changes: Record<string, unknown> = {}
  for (const key of Object.keys(after) as (keyof typeof after)[]) {
    if (!isCreator && (CREATOR_ONLY_FIELDS as readonly string[]).includes(key)) continue
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) changes[key] = after[key]
  }
  return changes as UpdateTaskInput
}

const FORM_FIELD_OF_KEY: Record<string, TaskFormField> = {
  body: 'description',
  reminderOffsetsMinutes: 'reminders',
}

const formField = (key: string): TaskFormField =>
  FORM_FIELD_OF_KEY[key] ?? (key in DEFAULT_TASK_FORM_VALUES ? (key as TaskFormField) : 'title')

/**
 * Validates the form with the contract's `createTaskInput` (ADR-0006) and answers each refusal on the form field it
 * names, in pt-BR. A refusal the form has no field for lands on the title, so the submit never goes through with
 * an error the resolver saw.
 */
export const taskFormResolver: Resolver<TaskFormValues> = async (values) => {
  const parsed = createTaskInput.safeParse(toTaskCandidate(values))
  if (parsed.success) return { values, errors: {} }
  const errors: Record<string, { type: string; message: string }> = {}
  for (const issue of parsed.error.issues) {
    const key = issue.path[0]
    const field = typeof key === 'string' ? formField(key) : 'title'
    if (!errors[field]) errors[field] = { type: issue.code, message: validationMessage(field, issue.code) }
  }
  return { values: {}, errors: errors as FieldErrors<TaskFormValues> }
}
