import { agendaEntryInsertSchema, agendaEntrySelectSchema, agendaEntryUpdateSchema } from '@tc96/database/schemas'
import type { z } from 'zod'
import { checkAgendaDates, createAgendaShape, updateAgendaShape } from './query'

// The schemas built on the table. The keys picked from it are the keys of the rules in query.ts, and the rules
// replace the generated fields, so the table-free input and the door schema cannot drift.
const pickOf = <T extends object>(rules: T) =>
  Object.fromEntries(Object.keys(rules).map((key) => [key, true])) as { [K in keyof T]: true }

// The client never sends `organizationId`, `organizerUserId` or `cancelledAt`: the server adds them after parsing.
export const createAgendaBody = agendaEntryInsertSchema
  .pick(pickOf(createAgendaShape))
  .extend(createAgendaShape)
  .strict()
  .superRefine(checkAgendaDates)

export const updateAgendaBody = agendaEntryUpdateSchema
  .pick(pickOf(updateAgendaShape))
  .extend(updateAgendaShape)
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'Send at least one field' })
  .superRefine(checkAgendaDates)

// What leaves: not the workspace key; the organizer and `cancelledAt` stay, so the admin can tell who may change
// the entry and whether it is cancelled (AC-60). Never `.strict()`: a 422 would echo the row.
export const agendaResponse = agendaEntrySelectSchema.omit({ organizationId: true })

export type CreateAgendaBody = z.infer<typeof createAgendaBody>
export type UpdateAgendaBody = z.infer<typeof updateAgendaBody>
export type AgendaResponse = z.infer<typeof agendaResponse>
