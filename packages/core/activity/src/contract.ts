import { z } from 'zod'

// The activity contract, written by hand: its test/contracts.test.ts in @tc96/database fails when it and the
// `activity_events` table drift apart.

// Each domain names its own records (`task`, `invoice_line`); the table holds them as text, checked by the same pattern.
export const activityEntityType = z.string().regex(/^[a-z]+(_[a-z]+)*$/, 'Write the entity type in snake_case')

// Only closed-catalog values travel in `from`/`to`; free text and personal data record the field alone.
const activityValue = z.union([z.string(), z.number(), z.boolean()]).nullable()

export const activityChange = z
  .object({
    field: z.string().min(1),
    from: activityValue.optional(),
    to: activityValue.optional(),
  })
  .strict()

export const recordActivityInput = z
  .object({
    organizationId: z.number().int().positive(),
    entityId: z.number().int(),
    entityType: activityEntityType,
    // Null is the system acting.
    actorUserId: z.number().int().positive().nullable(),
    action: z.string().regex(/^[a-z_]+\.[a-z_]+$/, 'Write the action as `<entity>.<verb>`'),
    changes: z.array(activityChange).default([]),
  })
  .strict()

// Decides which columns leave: the store reads only its keys; the actor's name comes from users through `ActorNames`. Hide a
// column with `.omit()`; test/public-fields.test.ts pins the list.
export const activityEventResponse = z.object({
  id: z.number().int(),
  entityId: z.number().int(),
  action: z.string(),
  actorType: z.enum(['user', 'system']),
  occurredAt: z.date(),
  entityType: activityEntityType,
  actor: z.object({ id: z.number().int(), name: z.string() }).nullable(),
  changes: z.array(activityChange),
})

export const listActivityQuery = z
  .object({
    // The id of the last event of the previous page.
    cursor: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(5),
  })
  .strict()

export const activityPage = z.object({
  items: z.array(activityEventResponse),
  nextCursor: z.number().int().nullable(),
})

export type ActivityEntityType = z.infer<typeof activityEntityType>
export type ActivityChange = z.infer<typeof activityChange>
export type RecordActivityInput = z.input<typeof recordActivityInput>
export type ActivityEvent = z.infer<typeof activityEventResponse>
export type ListActivityQuery = z.infer<typeof listActivityQuery>
export type ActivityPage = z.infer<typeof activityPage>
