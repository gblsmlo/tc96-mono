import { useSuspenseQuery } from '@tanstack/react-query'
import { platformQueries } from '../lib/platform-queries'
import { PlatformUsersPage } from '../pages/platform-users-page'

/** Reads the cache the loader filled and hands the page plain props, so the page renders in a test. */
export function PlatformRoutePage() {
  const { data } = useSuspenseQuery(platformQueries.users())
  return <PlatformUsersPage result={data} />
}
