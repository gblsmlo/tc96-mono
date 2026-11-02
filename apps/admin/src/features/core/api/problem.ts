import { z } from 'zod'

/**
 * The api's problem body (RFC 9457), as the api answers it. The api is another app, so the admin keeps its own
 * copy of the shape and parses what arrives with it. `title` and `detail` are English and never reach the screen:
 * the UI maps `status`, the problem code and `errors[].path` to pt-BR text (ADR-0005 §6).
 */
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  errors: z.array(z.object({ path: z.array(z.string()), message: z.string() })).optional(),
})

export type Problem = z.infer<typeof problemSchema>

const PROBLEM_TYPE_PREFIX = 'urn:tc96:problem:'

/** The code a problem carries in its `type` (`slug-taken`, `last-owner`), or `null` for `about:blank`. */
export const problemCode = (problem: Problem): string | null =>
  problem.type.startsWith(PROBLEM_TYPE_PREFIX) ? problem.type.slice(PROBLEM_TYPE_PREFIX.length) : null

/** The error a query or a mutation throws in the browser: it carries the whole problem, `status` and `errors` included. */
export class ApiProblemError extends Error {
  readonly problem: Problem

  constructor(problem: Problem) {
    super(`api answered ${problem.status}`)
    this.name = 'ApiProblemError'
    this.problem = problem
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const fallback = (status: number): Problem => ({ type: 'about:blank', title: 'Error', status })

/**
 * Anything a read or a write can fail with, as a `Problem`: an `ApiProblemError`, Eden's `{ status, value }`
 * (the value is the api's problem body), or a plain `Error` such as a failed `fetch`. A failure that is not an
 * api answer has no status of its own and becomes a 500, so it reads as a server failure and may be retried.
 */
export function toProblem(error: unknown): Problem {
  if (error instanceof ApiProblemError) return error.problem
  if (isRecord(error)) {
    const status = typeof error.status === 'number' && Number.isInteger(error.status) ? error.status : 500
    const body = problemSchema.safeParse(error.value)
    if (body.success) return body.data
    return fallback(status)
  }
  return fallback(500)
}

/**
 * What a server function answers. The problem travels as data, not as a thrown error: a thrown value crosses the
 * server-function boundary as an `Error` that keeps its message and not its fields, and the UI needs `status` and
 * `errors` (ADR-0005 Open question 1, answered by the integration test of this file).
 */
export type Settled<T> = { ok: true; data: T } | { ok: false; problem: Problem }

type EdenResult<T> = { data: T | null; error: unknown }

/** A write's answer: the data, or the problem. */
export function settle<T>(result: EdenResult<T>): Settled<NonNullable<T>> {
  if (result.error) return { ok: false, problem: toProblem(result.error) }
  return { ok: true, data: result.data as NonNullable<T> }
}

/** A read's answer: a 404 is the read's `null`, which the route turns into its not-found screen (TSQ-BASE-04). */
export function settleRead<T>(result: EdenResult<T>): Settled<NonNullable<T> | null> {
  const status = isRecord(result.error) ? result.error.status : undefined
  if (status === 404) return { ok: true, data: null }
  return settle(result)
}

/** The browser side of `Settled`: the data, or the problem thrown as an `ApiProblemError`. */
export function unwrap<T>(settled: Settled<T>): T {
  if (settled.ok) return settled.data
  throw new ApiProblemError(settled.problem)
}
