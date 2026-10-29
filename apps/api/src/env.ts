import { createEnv, databaseEnv, logEnv, nodeEnv, serverEnv, traceEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 * The Better Auth pair is the api's alone, so it is declared here, not in `@tc96/env`.
 */
export const env = createEnv({
  ...databaseEnv,
  ...serverEnv,
  ...logEnv,
  ...nodeEnv,
  ...traceEnv,
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
})
