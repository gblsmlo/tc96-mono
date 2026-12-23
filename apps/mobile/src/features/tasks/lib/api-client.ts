import { treaty } from '@elysia/eden'
import type { App } from '@tc96/api/app'

/**
 * The typed client of the api, on the device. A native `fetch` has no page whose cookies it could send, so the session
 * cookie goes by hand in each request, read again every time, and `credentials: 'omit'` keeps the system's own cookie
 * jar from sending a second one.
 */
export const createApiClient = (url: string, sessionCookie: () => Promise<string>) =>
  treaty<App>(url, { fetch: { credentials: 'omit' }, headers: async () => ({ cookie: await sessionCookie() }) })

export type Api = ReturnType<typeof createApiClient>
