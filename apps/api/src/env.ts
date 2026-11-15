import { authEnv } from '@tc96/auth-config'
import { createEnv, databaseEnv, serverEnv, traceEnv } from '@tc96/env'
import { z } from 'zod'
import { cookieDomainSchema } from './auth-options'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 * The Better Auth keys (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`) come from the `authEnv` of `@tc96/auth-config`.
 */
export const env = createEnv({
  ...databaseEnv,
  ...serverEnv,
  ...traceEnv,
  ...authEnv,
  // Deployment choices of this api, not of the auth family, so they stay here; `authOptionsFrom` reads them.
  /** The admin's origin, trusted by Better Auth because the admin proxies `/api/auth/*` (sign-out included). */
  ADMIN_URL: z.url().optional(),
  /**
   * The parent domain of web, admin and api in production (`example.com`, a bare hostname); unset, the session cookie
   * is host-only.
   */
  AUTH_COOKIE_DOMAIN: cookieDomainSchema.optional(),
})
