import { useSuspenseQuery } from '@tanstack/react-query'
import { organizationQueries } from '../lib/organization-queries'
import { InvitationsPage } from '../pages/invitations-page'

/** Reads the cache the loader filled and hands the page plain props, so the page renders in a test. */
export function InvitationsRoutePage() {
  const { data } = useSuspenseQuery(organizationQueries.invitations())
  return <InvitationsPage result={data} />
}
