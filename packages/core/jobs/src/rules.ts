const MINUTE_MS = 60_000

/** The wait before each retry; a failure after the last one makes the job `dead`. */
export const RETRY_DELAYS_MS = [1 * MINUTE_MS, 5 * MINUTE_MS] as const

export const DONE_RETENTION_DAYS = 30

export const retentionCutoff = (now: Date) => new Date(now.getTime() - DONE_RETENTION_DAYS * 24 * 60 * MINUTE_MS)

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
