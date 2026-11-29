import { env } from '../../../env'

/** Where a visitor goes once signed in: the admin's home, which sends them back to the page they asked for. */
export const adminHome = new URL('/', env.PUBLIC_ADMIN_URL).href
