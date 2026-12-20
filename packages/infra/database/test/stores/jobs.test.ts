import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { claim, complete, enqueue, fail, type JobsGateway, purgeDone, readJob, release, renew } from '@tc96/jobs'
import { eq } from 'drizzle-orm'
import { jobs } from '../../src/schemas'
import { createJobStore, createOrganizationStore } from '../../src/stores'
import type { TestDb } from '../../src/testing'
import { asAdmin, at, createQueueDb, inOrganization, MINUTE, plus, rowOf } from './jobs-helpers'

// The jobs store on an in-memory PostgreSQL (PGlite), as the api role, run through the real use-cases of @tc96/jobs
//: row-level security applies. A store on a transaction runs inside its organization, as the caller's
// `withOrganization` opens it; `claim` and `purgeDone` take the store on the database and open each scope themselves.

let db: TestDb
let queue: JobsGateway
let one: number
let two: number

beforeEach(async () => {
  ;({ db, one, two } = await createQueueDb())
  queue = createJobStore(db, createOrganizationStore(db))
})
afterEach(() => db.$client.close())

const t0 = at('2026-11-07T10:00:00Z')
const LEASE = 10 * MINUTE
const kinds = ['send-digest']

const add = (organizationId: number, dedupeKey: string | null = null, runAfter = t0) =>
  inOrganization(db, organizationId, (tx) =>
    enqueue(createJobStore(tx, createOrganizationStore(db)), {
      kind: 'send-digest',
      organizationId,
      payload: { day: '2026-11-07' },
      dedupeKey,
      runAfter,
    }),
  )
const take = (now: Date) => claim(queue, { kinds, leaseMs: LEASE, now })
const failAt = (organizationId: number, id: number, now: Date) =>
  inOrganization(db, organizationId, (tx) =>
    fail(createJobStore(tx, createOrganizationStore(db)), {
      organizationId,
      id,
      error: new Error('SMTP answered 503'),
      now,
    }),
  )

describe('queue', () => {
  test('reads a job by its id in its organization only', async () => {
    const { job } = await add(one)
    const ref = { organizationId: one, id: job.id }
    expect(
      await inOrganization(db, one, (tx) => readJob(createJobStore(tx, createOrganizationStore(db)), ref)),
    ).toMatchObject({
      id: job.id,
      state: 'queued',
    })
    expect(
      await inOrganization(db, two, (tx) => readJob(createJobStore(tx, createOrganizationStore(db)), ref)),
    ).toBeUndefined()
    expect(
      await inOrganization(db, two, (tx) =>
        readJob(createJobStore(tx, createOrganizationStore(db)), { organizationId: two, id: job.id }),
      ),
    ).toBeUndefined()
    expect(
      await inOrganization(db, one, (tx) =>
        readJob(createJobStore(tx, createOrganizationStore(db)), { ...ref, id: job.id + 1 }),
      ),
    ).toBeUndefined()
  })

  test('stores a job with every named column', async () => {
    const { job } = await add(one, 'send-digest:2026-11-07')
    expect(await rowOf(db, job.id)).toMatchObject({
      kind: 'send-digest',
      organizationId: one,
      payload: { day: '2026-11-07' },
      state: 'queued',
      dedupeKey: 'send-digest:2026-11-07',
      attempts: 0,
      runAfter: t0,
      leaseUntil: null,
      lastError: null,
    })

    const claimed = await take(t0)
    expect(claimed).toMatchObject({ id: job.id, state: 'running', attempts: 1, leaseUntil: plus(t0, LEASE) })
    await failAt(one, job.id, t0)
    expect(await rowOf(db, job.id)).toMatchObject({
      state: 'failed',
      attempts: 1,
      runAfter: plus(t0, MINUTE),
      leaseUntil: null,
      lastError: 'SMTP answered 503',
    })
  })

  test('refuses to enqueue for another organization than the one in scope', async () => {
    const refused = await inOrganization(db, one, (tx) =>
      enqueue(createJobStore(tx, createOrganizationStore(db)), {
        kind: 'send-digest',
        organizationId: two,
        payload: {},
      }),
    ).then(
      () => false,
      () => true,
    )
    expect(refused).toBe(true)
    expect(await asAdmin(db, (admin) => admin.$count(jobs))).toBe(0)
  })

  test('claims across organizations, and two claimers never take the same job', async () => {
    for (const organizationId of [one, two, one, two, one, two]) await add(organizationId)
    const taken: number[][] = [[], []]
    const claimer = async (into: number[]) => {
      for (let job = await take(t0); job; job = await take(t0)) into.push(job.id)
    }
    await Promise.all([claimer(taken[0]!), claimer(taken[1]!)])

    const all = [...taken[0]!, ...taken[1]!]
    expect(all).toHaveLength(6)
    expect(new Set(all).size).toBe(6)
    const rows = await asAdmin(db, (admin) => admin.select({ state: jobs.state, attempts: jobs.attempts }).from(jobs))
    expect(rows.every(({ state, attempts }) => state === 'running' && attempts === 1)).toBe(true)
  })

  test('claims only the kinds asked for and refuses a kind outside the contract', async () => {
    await add(one)
    expect(await claim(queue, { kinds: ['other-kind'], leaseMs: LEASE, now: t0 })).toBeUndefined()
    const refused = await claim(queue, { kinds: ['Other'], leaseMs: LEASE, now: t0 }).then(
      () => false,
      () => true,
    )
    expect(refused).toBe(true)
  })

  test('retries after 1 and 5 minutes then marks dead on the third failure', async () => {
    const { job } = await add(one)
    let now = t0
    for (const [attempt, wait] of [
      [1, 1],
      [2, 5],
    ] as const) {
      expect(await take(now)).toMatchObject({ id: job.id, attempts: attempt })
      await failAt(one, job.id, now)
      expect(await rowOf(db, job.id)).toMatchObject({
        state: 'failed',
        attempts: attempt,
        runAfter: plus(now, wait * MINUTE),
        lastError: 'SMTP answered 503',
      })
      expect(await take(plus(now, wait * MINUTE - 1000))).toBeUndefined()
      now = plus(now, wait * MINUTE)
    }
    expect(await take(now)).toMatchObject({ id: job.id, attempts: 3 })
    await inOrganization(db, one, (tx) =>
      fail(createJobStore(tx, createOrganizationStore(db)), {
        organizationId: one,
        id: job.id,
        error: new Error('SMTP answered 429'),
        now,
      }),
    )
    expect(await rowOf(db, job.id)).toMatchObject({ state: 'dead', attempts: 3, lastError: 'SMTP answered 429' })
    expect(await take(plus(now, 24 * 60 * MINUTE))).toBeUndefined()
  })

  test('fail returns failed on the first and second failures and dead on the third', async () => {
    const { job } = await add(one)
    const states: unknown[] = []
    for (const now of [t0, plus(t0, MINUTE), plus(t0, 6 * MINUTE)]) {
      await take(now)
      states.push(await failAt(one, job.id, now))
    }
    expect(states).toEqual(['failed', 'failed', 'dead'])
    expect(await failAt(one, job.id, plus(t0, 7 * MINUTE))).toBeNull()
  })

  test('a second job with a live dedupe key adds none, and another organization may use the same key', async () => {
    const key = 'send-digest:manual'
    const first = await add(one, key)
    const queued = await add(one, key)
    expect(queued).toEqual({ job: first.job, created: false })

    await take(t0)
    const whileRunning = await add(one, key)
    expect(whileRunning.created).toBe(false)
    expect(whileRunning.job.id).toBe(first.job.id)
    expect((await add(two, key)).created).toBe(true)
    expect(await asAdmin(db, (admin) => admin.$count(jobs))).toBe(2)

    await inOrganization(db, one, (tx) =>
      complete(createJobStore(tx, createOrganizationStore(db)), {
        organizationId: one,
        id: first.job.id,
        result: { sent: 0 },
        now: t0,
      }),
    )
    const afterDone = await add(one, key)
    expect(afterDone.created).toBe(true)
    expect(await asAdmin(db, (admin) => admin.$count(jobs))).toBe(3)
  })

  test('reclaims a running job whose lease ended', async () => {
    const { job } = await add(one)
    expect((await take(t0))?.id).toBe(job.id)
    expect(await take(plus(t0, LEASE - 1000))).toBeUndefined()
    const again = await take(plus(t0, LEASE))
    expect(again).toMatchObject({ id: job.id, state: 'running', attempts: 2, leaseUntil: plus(t0, 2 * LEASE) })
  })

  test('a renewed lease is not reclaimed', async () => {
    const { job } = await add(one)
    await take(t0)
    const renewed = await inOrganization(db, one, (tx) =>
      renew(createJobStore(tx, createOrganizationStore(db)), {
        organizationId: one,
        id: job.id,
        leaseMs: LEASE,
        now: plus(t0, MINUTE),
      }),
    )
    expect(renewed).toBe(true)
    expect(await take(plus(t0, LEASE))).toBeUndefined()
    expect((await take(plus(t0, LEASE + MINUTE)))?.id).toBe(job.id)
  })

  test('release hands a running job back to the queue without spending an attempt', async () => {
    const { job } = await add(one)
    await take(t0)
    expect(
      await inOrganization(db, one, (tx) =>
        release(createJobStore(tx, createOrganizationStore(db)), { organizationId: one, id: job.id }),
      ),
    ).toBe(true)
    expect(await rowOf(db, job.id)).toMatchObject({ state: 'queued', attempts: 0, leaseUntil: null, startedAt: null })
  })

  test('purges done jobs older than 30 days in every organization and keeps dead ones', async () => {
    const ids = await Promise.all([add(one), add(two), add(one), add(two)]).then((added) =>
      added.map(({ job }) => job.id),
    )
    const [old, recent, dead, oldOfTwo] = ids as [number, number, number, number]
    const now = at('2026-11-07T00:00:00Z')
    await asAdmin(db, async (admin) => {
      const daysAgo = (days: number, seconds = 0) => plus(now, -days * 24 * 60 * MINUTE - seconds * 1000)
      const set = (id: number, state: 'done' | 'dead', finishedAt: Date) =>
        admin.update(jobs).set({ state, finishedAt }).where(eq(jobs.id, id))
      await set(old, 'done', daysAgo(30, 1))
      await set(recent, 'done', daysAgo(30, -1))
      await set(dead, 'dead', daysAgo(90))
      await set(oldOfTwo, 'done', daysAgo(31))
    })

    expect(await purgeDone(queue, { now })).toBe(2)
    const left = await asAdmin(db, (admin) => admin.select({ id: jobs.id, state: jobs.state }).from(jobs))
    expect(left.sort((a, b) => a.id - b.id)).toEqual([
      { id: recent, state: 'done' },
      { id: dead, state: 'dead' },
    ])
  })
})
