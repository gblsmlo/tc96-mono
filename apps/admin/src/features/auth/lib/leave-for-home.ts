import { redirect } from '@tanstack/react-router'
import { FIRST_PAGE } from '../../../config/constants'

/**
 * Where the admin's home (`/`) sends a signed-in visitor: the page the return-to cookie kept, or the users list on its
 * first page. It never answers: it always throws the redirect. A pure function, so the home's guard only reads the
 * cookie and passes the page here.
 */
export function leaveForHome(kept: string | null): never {
  if (kept) throw redirect({ href: kept })
  throw redirect({ to: '/users', search: FIRST_PAGE })
}
