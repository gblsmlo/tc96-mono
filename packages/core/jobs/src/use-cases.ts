import { type EnqueueJobInput, type Job, type JobKind, enqueueJobInput, jobKind } from './contract'
import type { ClaimJob, JobRef, JobsGateway } from './gateway'
import { RETRY_DELAYS_MS, errorMessage, retentionCutoff } from './rules'

/** Adds the job, or keeps the queued, running or retrying one of the organization with the same dedupe key. */
export async function enqueue(jobs: JobsGateway, input: EnqueueJobInput): Promise<{ job: Job; created: boolean }> {
  const values = enqueueJobInput.parse(input)
  const created = await jobs.insert(values)
  if (created) return { job: created, created: true }
  const existing = values.dedupeKey
    ? await jobs.findLive({ organizationId: values.organizationId, dedupeKey: values.dedupeKey })
    : undefined
  if (!existing) throw new Error(`The job ${values.kind} was neither added nor found by its dedupe key`)
  return { job: existing, created: false }
}

/** One job of the organization by its id, in any state. */
export const readJob = (jobs: JobsGateway, ref: JobRef) => jobs.find(ref)

export type ClaimInput = { kinds: readonly JobKind[]; leaseMs: number; now?: Date }

/** Takes the next due job of the kinds, or one whose lease ended. Needs no organization. */
export async function claim(jobs: JobsGateway, { now = new Date(), ...input }: ClaimInput): Promise<Job | undefined> {
  for (const kind of input.kinds) jobKind.parse(kind)
  return jobs.claim({ ...input, now } satisfies ClaimJob)
}

type Running = JobRef & { now?: Date }

/** Pushes the lease of a running job forward; false when it is no longer running. */
export const renew = (jobs: JobsGateway, { now = new Date(), ...input }: Running & { leaseMs: number }) =>
  jobs.renew({ ...input, now })

export const complete = (
  jobs: JobsGateway,
  { now = new Date(), result = null, ...ref }: Running & { result?: unknown },
) => jobs.complete({ ...ref, result, now })

/**
 * Keeps the error and waits for the next retry, or marks the job `dead` once the retries are spent.
 * Answers the state it left, or null when the job was no longer running.
 */
export const fail = (jobs: JobsGateway, { now = new Date(), error, ...ref }: Running & { error: unknown }) =>
  jobs.fail({ ...ref, error: errorMessage(error), retryDelaysMs: RETRY_DELAYS_MS, now })

/** Hands a running job back to the queue without spending an attempt, as the worker stops. */
export const release = (jobs: JobsGateway, ref: JobRef) => jobs.release(ref)

/** Deletes the `done` jobs older than the retention, in every organization; `dead` jobs stay. */
export const purgeDone = (jobs: JobsGateway, { now = new Date() }: { now?: Date } = {}) =>
  jobs.purgeDone({ olderThan: retentionCutoff(now) })
