import { toProblem } from './problem'

const MAX_RETRIES = 3

/**
 * A query retries a server failure and a network failure, never an answer the client caused: a 4xx will
 * answer the same again (ADR-0005 §6). `toProblem` reads an error that is not an api answer as a 500, so it retries.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false
  const { status } = toProblem(error)
  return !(status >= 400 && status < 500)
}
