import type { Job, JobKind } from './contract'

// The ports of the jobs domain (ADR-0011): what it needs from storage, in its own words. `@tc96/database/stores`
// implements them (`createJobStore`).
//
// Every method but `claim` and `purgeDone` runs on the store's database handle, which the caller opens already inside
// the job's organization (`withOrganization`), so the job commits or rolls back with the write that enqueued it; each
// query filters by `organizationId` too. `claim` and `purgeDone` need no organization: the store visits each one.

export type JobRef = { organizationId: number; id: number }

/** A job to add, as the store writes it. */
export type NewJob = {
  organizationId: number
  kind: JobKind
  payload: unknown
  dedupeKey?: string | null
  runAfter?: Date
  createdByUserId?: number | null
}

export type ClaimJob = { kinds: readonly JobKind[]; leaseMs: number; now: Date }

export interface JobsGateway {
  /** Adds the job, or `undefined` when a live job of the organization already holds its dedupe key. */
  insert(job: NewJob): Promise<Job | undefined>
  /** The queued, running or retrying job of the organization with this dedupe key. */
  findLive(input: { organizationId: number; dedupeKey: string }): Promise<Job | undefined>
  /** One job of the organization by its id, in any state. */
  find(ref: JobRef): Promise<Job | undefined>
  /**
   * Takes the next due job of the kinds, or one whose lease ended, as `running` under a lease, with `attempts + 1`.
   * One claimer per job: two concurrent calls never take the same one.
   */
  claim(input: ClaimJob): Promise<Job | undefined>
  /** The five below answer false (or null) when the job is no longer running. */
  renew(input: JobRef & { leaseMs: number; now: Date }): Promise<boolean>
  complete(input: JobRef & { result: unknown; now: Date }): Promise<boolean>
  /**
   * Keeps the error and waits `retryDelaysMs[attempts - 1]` for the next retry, or marks the job `dead` once the
   * attempts pass the list. Answers the state it left.
   */
  fail(
    input: JobRef & { error: string; retryDelaysMs: readonly number[]; now: Date },
  ): Promise<'failed' | 'dead' | null>
  /** Hands a running job back to the queue without spending an attempt. */
  release(ref: JobRef): Promise<boolean>
  /** Deletes the `done` jobs finished before `olderThan`, in every organization; answers how many. */
  purgeDone(input: { olderThan: Date }): Promise<number>
}
