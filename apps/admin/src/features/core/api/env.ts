import { createEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * The admin server's variables, validated once on first use and never on import. Server-only: it is reached through
 * `features/core/server`, never the `core` barrel, so neither the api's address nor the proxy secret enters the browser
 * graph. The defaults are the local-development addresses (api :3000, web :5000); a deployed admin sets both.
 *
 * `AUTH_PROXY_SECRET` is the value the api holds: the admin sends it with the client address on `/api/auth/*`, and the
 * api trusts that address only then. Absent (`''`) means the admin sends no secret, and the api never trusts it.
 */
const shape = {
  API_URL: z.url().default('http://localhost:3000'),
  WEB_URL: z.url().default('http://localhost:5000'),
  AUTH_PROXY_SECRET: z.union([z.literal(''), z.string().min(32)]).default(''),
}

let cached: ReturnType<typeof read> | undefined

const read = (source?: Record<string, string | undefined>) => createEnv(shape, source)

/** Server-only. Pass a `source` in a test; the server reads `process.env`. */
export const serverEnv = (source?: Record<string, string | undefined>) => {
  if (source) return read(source)
  cached ??= read()
  return cached
}
