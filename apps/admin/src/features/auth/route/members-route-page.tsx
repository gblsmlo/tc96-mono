import { useSuspenseQuery } from '@tanstack/react-query'
import { organizationQueries } from '../lib/organization-queries'
import { MembersPage } from '../pages/members-page'

/** Reads the cache the loader filled and hands the page plain props, so the page renders in a test. */
export function MembersRoutePage() {
  const { data } = useSuspenseQuery(organizationQueries.members())
  return <MembersPage result={data} />
}
