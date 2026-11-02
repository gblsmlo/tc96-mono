import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { type Settled, settle } from '../../core'
import { type ApiClient, createApiClient, serverEnv } from '../../core/server'
import { type AppContext, type AppSession, resolveAppContext, resolveOnboarding } from '../guards'
import { guardInput } from './guard-input'

/**
 * The caller's user and access decision, read from the api with the request's cookie. A 401 on either read is
 * "signed out", not a failure; any other failure comes back as the problem.
 */
export async function readAppSession(api: ApiClient): Promise<Settled<AppSession>> {
  const [me, current] = await Promise.all([api.me.get(), api.workspaces.current.get()])
  if (me.error?.status === 401 || current.error?.status === 401) return { ok: true, data: { user: null, access: null } }
  const user = settle(me)
  if (!user.ok) return user
  const access = settle(current)
  if (!access.ok) return access
  return { ok: true, data: { user: user.data, access: access.data } }
}

/**
 * The guard of `_app`, on the server: it holds the cookie and `WEB_URL`, and a redirect it throws (login,
 * onboarding, no-access) crosses to the router intact. A read failure travels as data, with its `status`.
 * The path is the one the user asked for, so login can bring them back to it.
 */
export const getAppContextFn = createServerFn({ method: 'GET' })
  .validator(guardInput)
  .handler(async ({ data }): Promise<Settled<AppContext>> => {
    const env = serverEnv()
    const session = await readAppSession(createApiClient(getRequestHeader('cookie'), env.API_URL))
    if (!session.ok) return session
    return { ok: true, data: resolveAppContext(session.data, { path: data.path, webUrl: env.WEB_URL }) }
  })

/**
 * The guard of `/onboarding`, on the server: it answers when the user may see the form, and throws the redirect
 * (login, workspace home, no-access) otherwise. A read failure travels as data, like `getAppContextFn`.
 */
export const getOnboardingFn = createServerFn({ method: 'GET' })
  .validator(guardInput)
  .handler(async ({ data }): Promise<Settled<null>> => {
    const env = serverEnv()
    const session = await readAppSession(createApiClient(getRequestHeader('cookie'), env.API_URL))
    if (!session.ok) return session
    resolveOnboarding(session.data, { path: data.path, webUrl: env.WEB_URL })
    return { ok: true, data: null }
  })
