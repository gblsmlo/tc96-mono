import { authEnv } from '@tc96/auth-config'
import { createEnv, databaseEnv, serverEnv, traceEnv } from '@tc96/env'
import { apiAuthEnv } from './auth-options'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 * The Better Auth keys (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`) come from the `authEnv` of `@tc96/auth-config`;
 * `apiAuthEnv`, spread after it, narrows `WEB_URL` to http(s) and adds `ADMIN_URL` and `AUTH_COOKIE_DOMAIN`.
 */
export const env = createEnv({
  ...databaseEnv,
  ...serverEnv,
  ...traceEnv,
  ...authEnv,
  ...apiAuthEnv,
})
