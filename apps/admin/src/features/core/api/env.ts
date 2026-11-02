import { createEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * The admin server's variables, validated once on first use and never on import: this module is also
 * reachable from the browser bundle, which has no `process.env`. The defaults are the local-development
 * addresses (api :3000, web :5000); a deployed admin sets both.
 */
const shape = {
  API_URL: z.url().default('http://localhost:3000'),
  WEB_URL: z.url().default('http://localhost:5000'),
}

let cached: ReturnType<typeof read> | undefined

const read = (source?: Record<string, string | undefined>) => createEnv(shape, source)

/** Server-only. Pass a `source` in a test; the server reads `process.env`. */
export const serverEnv = (source?: Record<string, string | undefined>) => {
  if (source) return read(source)
  cached ??= read()
  return cached
}
