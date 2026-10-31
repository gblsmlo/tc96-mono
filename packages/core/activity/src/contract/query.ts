import { z } from 'zod'

// The table-free surface of the activity package: what the admin's browser bundle imports. This file imports only zod.

// What a trail may say. The column is free text: a fork adds an action here, and no enum has to follow.
export const ACTIVITY_ACTIONS = [
  'created',
  'updated',
  'completed',
  'cancelled',
  'deleted',
  'document_attached',
  'document_removed',
] as const

// One changed field. `from` and `to` are whatever the field held, so they stay `unknown`.
export const activityChange = z.object({ field: z.string(), from: z.unknown(), to: z.unknown() })

// What leaves: the actor is who (`null` for the system), the workspace and the subject stay on the server.
// A document's events carry its name (AC-38, AC-61).
export const activityEventResponse = z.object({
  id: z.number().int().positive(),
  at: z.date(),
  action: z.string(),
  actor: z.object({ id: z.number().int().positive(), name: z.string() }).nullable(),
  changes: z.array(activityChange),
  documentName: z.string().nullable(),
})

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number]
export type ActivityChange = z.infer<typeof activityChange>
export type ActivityEventResponse = z.infer<typeof activityEventResponse>
