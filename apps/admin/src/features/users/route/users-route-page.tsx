import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { usersQueries } from '../lib/users-queries'
import { UsersPage } from '../pages/users-page'

const route = getRouteApi('/_authed/users/')

/** Reads the URL and the cache the loader filled, and hands the page plain props, so the page renders in a test. */
export function UsersRoutePage() {
  const search = route.useSearch()
  const { data } = useSuspenseQuery(usersQueries.list(search))
  return <UsersPage result={data} search={search} />
}
