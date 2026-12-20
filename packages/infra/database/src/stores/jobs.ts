import type { Job, JobsGateway } from '@tc96/jobs'
import { and, asc, eq, inArray, lt, sql } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { withOrganization } from '../organization-scope'
import { jobs } from '../schemas'

// The jobs store: the SQL behind the `JobsGateway` port of @tc96/jobs. `jobs` is a tenant table. Every
// method but `claim` and `purgeDone` runs on `db` as the caller handed it, already inside `withOrganization`, so the
// job commits or rolls back with the write that enqueued it. `claim` and `purgeDone` visit each organization in id
// order, each inside its own `withOrganization`: no `SECURITY DEFINER` function and no role with `BYPASSRLS`.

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
} satisfies Record<keyof Job, unknown>

const instant = (date: Date) => sql`${date.toISOString()}::timestamptz`
const after = (date: Date, ms: number) => sql`${instant(date)} + make_interval(secs => ${ms / 1000})`

const byRef = ({ organizationId, id }: { organizationId: number; id: number }) =>
  and(eq(jobs.organizationId, organizationId), eq(jobs.id, id))
const running = (ref: { organizationId: number; id: number }) => and(byRef(ref), eq(jobs.state, 'running'))
const touched = async (rows: Promise<unknown[]>) => (await rows).length > 0

/** The organization ids `claim` and `purgeDone` visit, in id order: auth's `createOrganizationStore` (ARCH-07). */
export type OrganizationIds = { ids(): Promise<number[]> }

/**
 * The jobs gateway on `db`, which may be a transaction already inside its organization. Opens nothing. The
 * organizations come from auth's store, handed in by the composition root: this store reads no `organizations` row.
 */
export function createJobStore(db: Database, organizations: OrganizationIds): JobsGateway {
  const claimIn = async (
    tx: Database,
    organizationId: number,
    kinds: readonly string[],
    leaseMs: number,
    now: Date,
  ) => {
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

  return {
    async insert(job) {
      const [created] = await db.insert(jobs).values(job).onConflictDoNothing().returning(columns)
      return created
    },

    async findLive({ organizationId, dedupeKey }) {
      const [job] = await db
        .select(columns)
        .from(jobs)
        .where(
          and(eq(jobs.organizationId, organizationId), eq(jobs.dedupeKey, dedupeKey), inArray(jobs.state, LIVE_STATES)),
        )
      return job
    },

    async find(ref) {
      const [job] = await db.select(columns).from(jobs).where(byRef(ref))
      return job
    },

    async claim({ kinds, leaseMs, now }) {
      for (const organizationId of await organizations.ids()) {
        const job = await withOrganization(db, organizationId, (tx) => claimIn(tx, organizationId, kinds, leaseMs, now))
        if (job) return job
      }
      return undefined
    },

    renew: ({ leaseMs, now, ...ref }) =>
      touched(
        db
          .update(jobs)
          .set({ leaseUntil: after(now, leaseMs) })
          .where(running(ref))
          .returning({ id: jobs.id }),
      ),

    complete: ({ result, now, ...ref }) =>
      touched(
        db
          .update(jobs)
          .set({ state: 'done', result, finishedAt: now, leaseUntil: null })
          .where(running(ref))
          .returning({ id: jobs.id }),
      ),

    async fail({ error, retryDelaysMs, now, ...ref }) {
      const byAttempt = (whenAttempt: (index: number) => ReturnType<typeof sql>, otherwise: ReturnType<typeof sql>) =>
        sql`case ${jobs.attempts} ${sql.join(
          retryDelaysMs.map((_, index) => sql`when ${index + 1} then ${whenAttempt(index)}`),
          sql` `,
        )} else ${otherwise} end`
      const [row] = await db
        .update(jobs)
        .set({
          state: byAttempt(() => sql`'failed'::job_state`, sql`'dead'::job_state`),
          runAfter: byAttempt((index) => after(now, retryDelaysMs[index] ?? 0), sql`${jobs.runAfter}`),
          lastError: error,
          finishedAt: now,
          leaseUntil: null,
        })
        .where(running(ref))
        .returning({ state: jobs.state })
      if (!row) return null
      return row.state === 'dead' ? 'dead' : 'failed'
    },

    release: (ref) =>
      touched(
        db
          .update(jobs)
          .set({ state: 'queued', attempts: sql`${jobs.attempts} - 1`, leaseUntil: null, startedAt: null })
          .where(running(ref))
          .returning({ id: jobs.id }),
      ),

    async purgeDone({ olderThan }) {
      let purged = 0
      for (const organizationId of await organizations.ids()) {
        const rows = await withOrganization(db, organizationId, (tx) =>
          tx
            .delete(jobs)
            .where(and(eq(jobs.organizationId, organizationId), eq(jobs.state, 'done'), lt(jobs.finishedAt, olderThan)))
            .returning({ id: jobs.id }),
        )
        purged += rows.length
      }
      return purged
    },
  }
}
