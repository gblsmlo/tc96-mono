import { env as rawEnv } from 'elysia'
import { z } from 'zod'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 */
const envSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
})

export const env = envSchema.parse(rawEnv)
