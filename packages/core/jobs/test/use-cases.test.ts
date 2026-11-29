import { describe, expect, test } from 'bun:test'
import {
  claim,
  DONE_RETENTION_DAYS,
  enqueue,
  enqueueJobInput,
  fail,
  type Job,
  type JobsGateway,
  purgeDone,
  RETRY_DELAYS_MS,
} from '../src'

// The use-cases on a gateway that records what it is asked: what the domain decides, with no database. The SQL is
// proved in @tc96/database's test/stores/jobs.test.ts.

const job = (overrides: Partial<Job> = {}): Job => ({
  id: 1,
  kind: 'send-digest',
  organizationId: 1,
  payload: {},
  state: 'queued',
  dedupeKey: null,
  attempts: 0,
  runAfter: new Date(0),
  leaseUntil: null,
  lastError: null,
  result: null,
  createdByUserId: null,
  startedAt: null,
  finishedAt: null,
  createdAt: new Date(0),
  ...overrides,
})

function gateway(overrides: Partial<JobsGateway> = {}) {
  const calls: { method: string; input: unknown }[] = []
  const fake = new Proxy(overrides, {
    get: (target, method: string) => async (input: unknown) => {
      calls.push({ method, input })
      const handler = target[method as keyof JobsGateway] as ((input: unknown) => unknown) | undefined
      return handler ? handler(input) : undefined
    },
  }) as JobsGateway
  return { fake, calls }
}

describe('enqueue', () => {
  test('refuses a kind that is not kebab-case before the gateway is asked', async () => {
    const { fake, calls } = gateway()
    await expect(enqueue(fake, { organizationId: 1, kind: 'SendDigest' })).rejects.toThrow()
    expect(calls).toEqual([])
  })

  test('gives the payload a default and answers the new job as created', async () => {
    const { fake, calls } = gateway({ insert: async () => job() })
    expect(await enqueue(fake, { organizationId: 1, kind: 'send-digest' })).toEqual({ job: job(), created: true })
    expect(calls[0]?.input).toMatchObject({ payload: {} })
  })

  test('answers the live job of the same dedupe key as not created', async () => {
    const live = job({ id: 7, dedupeKey: 'k', state: 'running' })
    const { fake } = gateway({ insert: async () => undefined, findLive: async () => live })
    expect(await enqueue(fake, { organizationId: 1, kind: 'send-digest', dedupeKey: 'k' })).toEqual({
      job: live,
      created: false,
    })
  })

  test('throws when the job was neither added nor found', async () => {
    const { fake } = gateway({ insert: async () => undefined })
    await expect(enqueue(fake, { organizationId: 1, kind: 'send-digest' })).rejects.toThrow('neither added nor found')
  })
})

describe('claim', () => {
  test('refuses a kind outside the contract', async () => {
    const { fake, calls } = gateway()
    await expect(claim(fake, { kinds: ['Other'], leaseMs: 1000 })).rejects.toThrow()
    expect(calls).toEqual([])
  })
})

describe('fail', () => {
  test('hands the gateway the message of the error and the retry delays', async () => {
    const { fake, calls } = gateway()
    const now = new Date(0)
    await fail(fake, { organizationId: 1, id: 1, error: new Error('SMTP answered 503'), now })
    expect(calls[0]).toEqual({
      method: 'fail',
      input: { organizationId: 1, id: 1, error: 'SMTP answered 503', retryDelaysMs: RETRY_DELAYS_MS, now },
    })
  })

  test('keeps the text of an error that is not an Error', async () => {
    const { fake, calls } = gateway()
    await fail(fake, { organizationId: 1, id: 1, error: 'boom' })
    expect(calls[0]?.input).toMatchObject({ error: 'boom' })
  })
})

describe('purgeDone', () => {
  test('cuts at the retention before now', async () => {
    const { fake, calls } = gateway({ purgeDone: async () => 2 })
    const now = new Date('2026-11-07T00:00:00Z')
    expect(await purgeDone(fake, { now })).toBe(2)
    expect(calls[0]?.input).toEqual({ olderThan: new Date(now.getTime() - DONE_RETENTION_DAYS * 24 * 60 * 60_000) })
  })
})

describe('enqueueJobInput', () => {
  test('refuses a key the caller may not set', () => {
    expect(enqueueJobInput.safeParse({ organizationId: 1, kind: 'send-digest', state: 'done' }).success).toBe(false)
  })
})
