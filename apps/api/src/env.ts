import { authEnv } from '@tc96/core-server'
import { createEnv, databaseEnv, serverEnv, traceEnv } from '@tc96/env'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 * The Better Auth keys (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`) come from `@tc96/core` (the `authEnv` of `@tc96/core-auth-config`).
 */
export const env = createEnv({
  ...databaseEnv,
  ...serverEnv,
  ...traceEnv,
  ...authEnv,
})
