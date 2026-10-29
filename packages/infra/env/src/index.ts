import { z } from 'zod'

/**
 * Validates an environment once, at boot: a missing or malformed variable fails here with the
 * names of every bad key, not on the first request that happens to need it.
 *
 * `source` defaults to `process.env`; tests pass a plain object.
 */
export const createEnv = <TShape extends z.ZodRawShape>(
  shape: TShape,
  source: Record<string, string | undefined> = process.env,
) => {
  const result = z.object(shape).safeParse(source)
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))]
    throw new Error(`Invalid environment: ${keys.join(', ')}\n${z.prettifyError(result.error)}`)
  }
  return result.data
}

/** Variables shared by more than one service. Compose them into a service's own shape. */
export const databaseEnv = {
  DATABASE_URL: z.url(),
}

export const serverEnv = {
  PORT: z.coerce.number().int().positive().default(3000),
}

/** Unset means production: the safe side for a guard such as the seed's. */
export const nodeEnv = {
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
}

export const logEnv = {
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
}

/** Both optional: without an endpoint the spans still get ids (they reach the logs), but go nowhere. */
export const traceEnv = {
  OTEL_EXPORTER_OTLP_ENDPOINT: z.url().optional(),
  OTEL_SERVICE_NAME: z.string().min(1).optional(),
}
