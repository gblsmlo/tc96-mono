import { createEnv } from '@tc96/env'
import { z } from 'zod'

// An origin the browser will be sent to or call: an http(s) URL with a concrete host. `javascript:`, `data:` and
// `file:` give the origin `null`, and an unset variable would compile to `undefined` in the bundle (ZOD-ENV).
const originUrl = z.url({ protocol: /^https?$/, hostname: /^[^*]+$/ })

/** The other apps' origins that the web build compiles into the bundle. */
export const publicEnvShape = {
  PUBLIC_API_URL: originUrl,
  PUBLIC_ADMIN_URL: originUrl,
}

/** Throws with the name of every missing or malformed key. */
export const parsePublicEnv = (source: Record<string, string | undefined>) => createEnv(publicEnvShape, source)
