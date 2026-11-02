import { createServerFn } from '@tanstack/react-start'
import { appendResponseHeader, getRequestHeader } from '@tanstack/react-start/server'
import { serverEnv } from '../../core/server'
import { signOut } from './sign-out'

/**
 * Ends the session and clears its cookie in the browser. Answers where to go next (`${WEB_URL}/login`): the
 * browser clears its query cache first, then leaves (`useLogout`).
 */
export const logoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  const env = serverEnv()
  const { setCookies, redirectTo } = await signOut({
    apiUrl: env.API_URL,
    webUrl: env.WEB_URL,
    cookie: getRequestHeader('cookie'),
    origin: getRequestHeader('origin'),
  })
  for (const cookie of setCookies) appendResponseHeader('set-cookie', cookie)
  return { redirectTo }
})
