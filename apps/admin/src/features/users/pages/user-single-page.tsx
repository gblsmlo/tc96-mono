import type { User } from '@tc96/users/contract'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../api/forbidden'
import { UserEditForm } from '../components/user-edit-form'
import { UserErrorPage } from './user-error-page'

/**
 * One member of the active organization (`/users/:id`), with the form that changes the name, inside the workspace
 * layout. `null` (an unknown id, or a user who is not a member) and a 403 are the error page.
 */
export function UserSinglePage({ result }: { result: User | Forbidden | null }) {
  if (result === null) return <UserErrorPage failure="not-found" />
  if (isForbidden(result)) return <UserErrorPage failure={result.reason} />
  return (
    <WorkspaceLayout title={vocabulary.users.edit}>
      <UserEditForm user={result} />
    </WorkspaceLayout>
  )
}
