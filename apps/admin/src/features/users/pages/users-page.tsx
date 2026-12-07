import type { UserPage } from '@tc96/users/contract'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../core'
import { UsersList } from '../components/users-list'
import { usersVocabulary } from '../vocabulary'
import type { UsersSearch } from '../route/search'
import { UserErrorPage } from './user-error-page'

type UsersPageProps = {
  result: UserPage | Forbidden
  search: UsersSearch
}

/**
 * The members of the active organization (`/users`), a page at a time, inside the workspace layout. A 403 is the error
 * page. There is no empty page: whoever may list the members is one of them.
 */
export function UsersPage({ result, search }: UsersPageProps) {
  if (isForbidden(result)) return <UserErrorPage failure={result.reason} />
  return (
    <WorkspaceLayout title={usersVocabulary.title}>
      <UsersList limit={search.limit} offset={search.offset} page={result} />
    </WorkspaceLayout>
  )
}
