import { type Database, withOrganization } from '@tc96/database'
import { jobs, organizations } from '@tc96/database/schemas'
import { and, asc, eq, inArray, lt, sql, type SQL } from 'drizzle-orm'
import { type EnqueueJobInput, type Job, type JobKind, enqueueJobInput, jobKind } from './contract'

// Every function but `claim` and `purgeDone` takes a `db` already under the job's organization (`withOrganization`):
// row-level security hides every other organization's jobs from it, and each query filters by it too.

const MINUTE_MS = 60_000

/** The wait before each retry; a failure after the last one makes the job `dead`. */
export const RETRY_DELAYS_MS = [1 * MINUTE_MS, 5 * MINUTE_MS] as const

export const DONE_RETENTION_DAYS = 30

const LIVE_STATES = ['queued', 'running', 'failed'] as const

const columns = {
  id: jobs.id,
  kind: jobs.kind,
  organizationId: jobs.organizationId,
  payload: jobs.payload,
  state: jobs.state,
  dedupeKey: jobs.dedupeKey,
  attempts: jobs.attempts,
  runAfter: jobs.runAfter,
  leaseUntil: jobs.leaseUntil,
  lastError: jobs.lastError,
  result: jobs.result,
  createdByUserId: jobs.createdByUserId,
  startedAt: jobs.startedAt,
  finishedAt: jobs.finishedAt,
  createdAt: jobs.createdAt,
}

const instant = (date: Date) => sql`${date.toISOString()}::timestamptz`
const after = (date: Date, ms: number) => sql`${instant(date)} + make_interval(secs => ${ms / 1000})`

/** Adds the job, or keeps the queued, running or retrying one of the organization with the same dedupe key. */
export async function enqueue(db: Database, input: EnqueueJobInput): Promise<{ job: Job; created: boolean }> {
  const values = enqueueJobInput.parse(input)
  const [created] = await db.insert(jobs).values(values).onConflictDoNothing().returning(columns)
  if (created) return { job: created, created: true }
  const [existing] = values.dedupeKey
    ? await db
        .select(columns)
        .from(jobs)
        .where(
          and(
            eq(jobs.organizationId, values.organizationId),
            eq(jobs.dedupeKey, values.dedupeKey),
            inArray(jobs.state, LIVE_STATES),
          ),
        )
    : []
  if (!existing) throw new Error(`The job ${values.kind} was neither added nor found by its dedupe key`)
  return { job: existing, created: false }
}

export type JobRef = { organizationId: number; id: number }

const byRef = ({ organizationId, id }: JobRef) => and(eq(jobs.organizationId, organizationId), eq(jobs.id, id))

/** One job of the organization by its id, in any state. */
export async function readJob(db: Database, ref: JobRef): Promise<Job | undefined> {
  const [job] = await db.select(columns).from(jobs).where(byRef(ref))
  return job
}

export type ClaimInput = { kinds: readonly JobKind[]; leaseMs: number; now?: Date }

const organizationIds = (db: Database) =>
  db
    .select({ id: organizations.id })
    .from(organizations)
    .orderBy(asc(organizations.id))
    .then((rows) => rows.map(({ id }) => id))

const claimIn = async (tx: Database, organizationId: number, { kinds, leaseMs, now = new Date() }: ClaimInput) => {
  const next = tx
    .select({ id: jobs.id })
    .from(jobs)
    .where(
      and(
        eq(jobs.organizationId, organizationId),
        inArray(jobs.kind, [...kinds]),
        sql`((${jobs.state} in ('queued', 'failed') and ${jobs.runAfter} <= ${instant(now)}) or (${jobs.state} = 'running' and ${jobs.leaseUntil} <= ${instant(now)}))`,
      ),
    )
    .orderBy(asc(jobs.runAfter), asc(jobs.id))
    .limit(1)
    .for('update', { skipLocked: true })
  const [job] = await tx
    .update(jobs)
    .set({
      state: 'running',
      attempts: sql`${jobs.attempts} + 1`,
      leaseUntil: after(now, leaseMs),
      startedAt: now,
      finishedAt: null,
    })
    .where(eq(jobs.id, sql`(${next})`))
    .returning(columns)
  return job
}

/**
 * Takes the next due job of the kinds, or one whose lease ended, as `running` under a lease (`FOR UPDATE SKIP LOCKED`).
 * Needs no organization: it visits each one in id order, inside its own `withOrganization`, and stops at the first job.
 */
export async function claim(db: Database, input: ClaimInput): Promise<Job | undefined> {
  for (const kind of input.kinds) jobKind.parse(kind)
  for (const organizationId of await organizationIds(db)) {
    const job = await withOrganization(db, organizationId, (tx) => claimIn(tx, organizationId, input))
    if (job) return job
  }
  return undefined
}

type RunningJob = JobRef & { now?: Date }

const running = (ref: JobRef) => and(byRef(ref), eq(jobs.state, 'running'))

const touched = async (rows: Promise<unknown[]>) => (await rows).length > 0

/** Pushes the lease of a running job forward; false when it is no longer running. */
export const renew = (db: Database, { now = new Date(), leaseMs, ...ref }: RunningJob & { leaseMs: number }) =>
  touched(
    db
      .update(jobs)
      .set({ leaseUntil: after(now, leaseMs) })
      .where(running(ref))
      .returning({ id: jobs.id }),
  )

export const complete = (
  db: Database,
  { now = new Date(), result = null, ...ref }: RunningJob & { result?: unknown },
) =>
  touched(
    db
      .update(jobs)
      .set({ state: 'done', result, finishedAt: now, leaseUntil: null })
      .where(running(ref))
      .returning({ id: jobs.id }),
  )

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const caseOfAttempts = (whenAttempt: (attempt: number, index: number) => SQL, otherwise: SQL) =>
  sql`case ${jobs.attempts} ${sql.join(
    RETRY_DELAYS_MS.map((_, index) => sql`when ${index + 1} then ${whenAttempt(index + 1, index)}`),
    sql` `,
  )} else ${otherwise} end`

/**
 * Keeps the error and waits for the next retry, or marks the job `dead` once the retries are spent.
 * Answers the state it left, or null when the job was no longer running.
 */
export async function fail(
  db: Database,
  { now = new Date(), error, ...ref }: RunningJob & { error: unknown },
): Promise<'failed' | 'dead' | null> {
  const [row] = await db
    .update(jobs)
    .set({
      state: caseOfAttempts(() => sql`'failed'::job_state`, sql`'dead'::job_state`),
      runAfter: caseOfAttempts((_, index) => after(now, RETRY_DELAYS_MS[index] ?? 0), sql`${jobs.runAfter}`),
      lastError: messageOf(error),
      finishedAt: now,
      leaseUntil: null,
    })
    .where(running(ref))
    .returning({ state: jobs.state })
  if (!row) return null
  return row.state === 'dead' ? 'dead' : 'failed'
}

/** Hands a running job back to the queue without spending an attempt, as the worker stops. */
export const release = (db: Database, ref: JobRef) =>
  touched(
    db
      .update(jobs)
      .set({ state: 'queued', attempts: sql`${jobs.attempts} - 1`, leaseUntil: null, startedAt: null })
      .where(running(ref))
      .returning({ id: jobs.id }),
  )

/** Deletes the `done` jobs older than the retention, in every organization; `dead` jobs stay. Needs no organization. */
export async function purgeDone(db: Database, { now = new Date() }: { now?: Date } = {}) {
  const olderThan = new Date(now.getTime() - DONE_RETENTION_DAYS * 24 * 60 * MINUTE_MS)
  let purged = 0
  for (const organizationId of await organizationIds(db)) {
    const rows = await withOrganization(db, organizationId, (tx) =>
      tx
        .delete(jobs)
        .where(and(eq(jobs.organizationId, organizationId), eq(jobs.state, 'done'), lt(jobs.finishedAt, olderThan)))
        .returning({ id: jobs.id }),
    )
    purged += rows.length
  }
  return purged
}
