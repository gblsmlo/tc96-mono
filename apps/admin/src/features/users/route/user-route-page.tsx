import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { parseUserId } from '../lib/user-id'
import { usersQueries } from '../lib/users-queries'
import { UserSinglePage } from '../pages/user-single-page'

const route = getRouteApi('/_authed/users/$id')

/** Reads the id and the cache the loader filled; an id that is not a user's is the not-found page, with no query. */
export function UserRoutePage() {
  const id = parseUserId(route.useParams().id)
  return id === null ? <UserSinglePage result={null} /> : <UserQueryPage id={id} />
}

function UserQueryPage({ id }: { id: number }) {
  const { data } = useSuspenseQuery(usersQueries.detail(id))
  return <UserSinglePage result={data} />
}
