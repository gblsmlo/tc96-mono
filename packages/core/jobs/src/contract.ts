import { z } from 'zod'

// The jobs contract, written by hand (ADR-0011): its test/contracts.test.ts in @tc96/database fails when it and the
// `jobs` table drift apart.

export const jobKind = z.string().regex(/^[a-z]+(-[a-z]+)*$/, 'Write the kind in kebab-case, as `send-digest`')

export const jobState = z.enum(['queued', 'running', 'done', 'failed', 'dead'])

export const enqueueJobInput = z
  .object({
    organizationId: z.number().int(),
    kind: jobKind,
    payload: z.record(z.string(), z.unknown()).default({}),
    dedupeKey: z.string().nullable().optional(),
    runAfter: z.date().optional(),
    createdByUserId: z.number().int().nullable().optional(),
  })
  .strict()

// The queue stores and returns whatever the job's kind puts in `payload` and `result`.
export const jobRecord = z.object({
  id: z.number().int(),
  kind: z.string(),
  organizationId: z.number().int(),
  payload: z.unknown(),
  state: jobState,
  dedupeKey: z.string().nullable(),
  attempts: z.number().int(),
  runAfter: z.date(),
  leaseUntil: z.date().nullable(),
  lastError: z.string().nullable(),
  result: z.unknown(),
  createdByUserId: z.number().int().nullable(),
  startedAt: z.date().nullable(),
  finishedAt: z.date().nullable(),
  createdAt: z.date(),
})

export type JobKind = z.infer<typeof jobKind>
export type JobState = z.infer<typeof jobState>
export type EnqueueJobInput = z.input<typeof enqueueJobInput>
export type Job = z.infer<typeof jobRecord>
