import { createServerOnlyFn } from '@tanstack/react-start'
import { createEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * The admin's server env, validated on each call: `API_URL`, the api the server functions and the `/api/auth/*`
 * proxy call, and `WEB_URL`, whose `/sign-in` the guard sends a visitor without a session to.
 *
 * A function, not a module constant, called only inside server handlers, and wrapped in `createServerOnlyFn`: the
 * Start compiler replaces its body with a throwing stub in the browser bundle, so neither the env reading nor its
 * values reach the client, even from a module the client imports.
 */
export const serverEnv = createServerOnlyFn(() => createEnv({ API_URL: z.url(), WEB_URL: z.url() }))
