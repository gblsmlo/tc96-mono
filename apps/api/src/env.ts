import { authEnv } from '@tc96/auth-config'
import { createEnv, databaseEnv, logEnv, serverEnv, traceEnv } from '@tc96/env'
import { z } from 'zod'
import { apiAuthEnv } from './auth-options'

/**
 * Validated once at boot: a missing or malformed DATABASE_URL fails here, not on the first query.
 * The Better Auth keys (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`) come from the `authEnv` of `@tc96/auth-config`;
 * `apiAuthEnv`, spread after it, narrows `WEB_URL` to http(s) and adds `ADMIN_URL`, `AUTH_COOKIE_DOMAIN` and
 * `AUTH_IP_ADDRESS_HEADERS`. `NODE_ENV` (default `production`) picks the email senders (`composeAuth`) and, in
 * development, the pretty log; `LOG_LEVEL` (default `info`) is the logger's level;
 * `MAIL_OUTBOX_FILE` is the development log mailer's outbox, ignored in production (with a warning).
 */
export const env = createEnv({
  ...databaseEnv,
  ...serverEnv,
  ...traceEnv,
  ...authEnv,
  ...apiAuthEnv,
  ...logEnv,
  MAIL_OUTBOX_FILE: z.string().min(1).optional(),
})
