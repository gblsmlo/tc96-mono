import { createServerOnlyFn } from '@tanstack/react-start'
import { createEnv } from '@tc96/env'
import { z } from 'zod'

// http(s) only: `z.url()` alone takes `foo:bar`, whose origin is the string "null".
const httpUrl = z.url({ protocol: /^https?$/ })

/** The shape `serverEnv` validates, exported for its test. */
export const serverEnvShape = { API_URL: httpUrl, WEB_URL: httpUrl, ADMIN_URL: httpUrl }

/**
 * The admin's server env, validated on each call: `API_URL`, the api the server functions and the `/api/auth/*`
 * proxy call; `WEB_URL`, whose `/sign-in` the guard sends a visitor without a session to; and `ADMIN_URL`, the
 * admin's own public origin, which the sign-in comes back to (never the request's `Host`, which the client sets).
 *
 * A function, not a module constant, called only inside server handlers, and wrapped in `createServerOnlyFn`: the
 * Start compiler replaces its body with a throwing stub in the browser bundle, so neither the env reading nor its
 * values reach the client, even from a module the client imports.
 */
export const serverEnv = createServerOnlyFn(() => createEnv(serverEnvShape))
