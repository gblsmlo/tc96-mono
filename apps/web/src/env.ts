import { authClientEnv } from '@tc96/auth-schemas/env'
import { createEnv } from '@tc96/env'

/**
 * The web's env, validated against `authClientEnv` of the auth family: a missing or malformed `PUBLIC_API_URL` or
 * `PUBLIC_ADMIN_URL` throws an `Error` naming the variable. `source` is explicit, so a test passes its own.
 */
export const parseClientEnv = (source: Record<string, string | undefined>) => createEnv(authClientEnv, source)

/**
 * The only place of `src/**` that reads `import.meta.env.PUBLIC_*` (test/env-boundary.test.ts fails on any other):
 * everything else imports `env`. Vite replaces each `import.meta.env.PUBLIC_*` with its value at build time, and the
 * islands render at build time too (`client:load` on a static site), so a missing or malformed value fails
 * `astro build` with the variable's name instead of shipping a page that redirects to `/undefined`.
 */
export const env = parseClientEnv({
  PUBLIC_API_URL: import.meta.env.PUBLIC_API_URL,
  PUBLIC_ADMIN_URL: import.meta.env.PUBLIC_ADMIN_URL,
})
