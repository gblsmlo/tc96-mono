import { z } from 'zod'

// The table-free surface of the agenda package: what the admin's browser bundle imports. The write rules live here
// once (ADR-0006); `agenda.ts` builds the table-bound door schemas from the same objects. This file imports only zod.

// A point in time: a Date, or an ISO 8601 string with an offset (what JSON carries). Same rule as
// `instantSchema` in @tc96/shared, which this file may not import.
const instant = z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))])

// What a client may set, one rule per field, with no default and no `optional`: the create input adds the
// defaults, and the update input makes every key optional. A nullable column keeps `.nullable()`, so `null` clears it.
// The organizer is the session's user and the workspace is the scope's: the server adds both after parsing.
export const agendaFieldRules = {
  title: z.string().trim().min(1).max(200),
  startsAt: instant,
  endsAt: instant,
  isAllDay: z.boolean(),
  description: z.string().trim().min(1).max(5000).nullable(),
  location: z.string().trim().min(1).max(200).nullable(),
}

export const createAgendaShape = {
  title: agendaFieldRules.title,
  startsAt: agendaFieldRules.startsAt,
  endsAt: agendaFieldRules.endsAt,
  isAllDay: agendaFieldRules.isAllDay.default(false),
  description: agendaFieldRules.description.optional(),
  location: agendaFieldRules.location.optional(),
}

// Every key optional, `null` clears a nullable one; no default, so an absent key stays untouched.
export const updateAgendaShape = {
  title: agendaFieldRules.title.optional(),
  startsAt: agendaFieldRules.startsAt.optional(),
  endsAt: agendaFieldRules.endsAt.optional(),
  isAllDay: agendaFieldRules.isAllDay.optional(),
  description: agendaFieldRules.description.optional(),
  location: agendaFieldRules.location.optional(),
}

// The end is not before the start (AC-30); equal is accepted. An update that carries only one of the two is
// checked against the stored row by the repository, and by the table.
export function checkAgendaDates(value: { startsAt?: Date; endsAt?: Date }, ctx: z.RefinementCtx): void {
  if (value.startsAt && value.endsAt && value.endsAt < value.startsAt) {
    ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'The end cannot be before the start' })
  }
}

export const createAgendaInput = z.object(createAgendaShape).strict().superRefine(checkAgendaDates)

// A PATCH body that carries nothing would make `set()` throw `No values to set` (DRZ-ZOD-06).
export const updateAgendaInput = z
  .object(updateAgendaShape)
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })
  .superRefine(checkAgendaDates)

// The window to list: an entry that overlaps it. A window that ends before it starts is a mistake.
export const listAgendaQuery = z
  .object({
    from: instant,
    to: instant,
    tag: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.to < value.from) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'The window cannot end before it starts' })
    }
  })

export const agendaParams = z.object({ id: z.coerce.number().int().positive() })

export type CreateAgendaInput = z.infer<typeof createAgendaInput>
export type UpdateAgendaInput = z.infer<typeof updateAgendaInput>
export type ListAgendaQuery = z.infer<typeof listAgendaQuery>
export type AgendaParams = z.infer<typeof agendaParams>
