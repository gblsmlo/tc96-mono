import type { UserPage } from '@tc96/users/contract'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../api/forbidden'
import { UsersList } from '../components/users-list'
import { UserErrorPage } from './user-error-page'

type UsersPageProps = {
  result: UserPage | Forbidden
  limit: number
  offset: number
}

/**
 * The members of the active organization (`/users`), a page at a time, inside the workspace layout. A 403 is the error
 * page. There is no empty page: whoever may list the members is one of them.
 */
export function UsersPage({ result, limit, offset }: UsersPageProps) {
  if (isForbidden(result)) return <UserErrorPage failure={result.reason} />
  return (
    <WorkspaceLayout title={vocabulary.users.title}>
      <UsersList limit={limit} offset={offset} page={result} />
    </WorkspaceLayout>
  )
}
