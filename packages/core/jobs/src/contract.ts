import { jobInsertSchema, jobSelectSchema } from '@tc96/database/schemas'
import { z } from 'zod'

export const jobKind = z.string().regex(/^[a-z]+(-[a-z]+)*$/, 'Write the kind in kebab-case, as `send-digest`')

export const enqueueJobInput = jobInsertSchema
  .pick({ organizationId: true, dedupeKey: true, runAfter: true, createdByUserId: true })
  .extend({ kind: jobKind, payload: z.record(z.string(), z.unknown()).default({}) })
  .strict()

// drizzle-zod reads a jsonb column as JSON; the queue stores and returns whatever the job's kind puts there.
export const jobRecord = jobSelectSchema
  .pick({
    id: true,
    kind: true,
    organizationId: true,
    payload: true,
    state: true,
    dedupeKey: true,
    attempts: true,
    runAfter: true,
    leaseUntil: true,
    lastError: true,
    result: true,
    createdByUserId: true,
    startedAt: true,
    finishedAt: true,
    createdAt: true,
  })
  .extend({ payload: z.unknown(), result: z.unknown() })

export type JobKind = z.infer<typeof jobKind>
export type EnqueueJobInput = z.input<typeof enqueueJobInput>
export type Job = z.infer<typeof jobRecord>
export type JobState = Job['state']
