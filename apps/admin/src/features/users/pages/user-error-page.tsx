import { Link, useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { FIRST_PAGE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import type { ForbiddenReason } from '../api/forbidden'
import { NoPermission } from '../components/no-permission'

/** Why a users screen has nothing to show: a 403 of the api (with its reason), a user who is not there, or a failure. */
export type UsersFailure = ForbiddenReason | 'not-found' | 'failed'

const isForbiddenReason = (failure: UsersFailure): failure is ForbiddenReason =>
  failure === 'no-organization' || failure === 'missing-permission' || failure === 'unknown'

/**
 * The screen of a users request that gave nothing to show, inside the workspace layout. A 403 (no active organization,
 * or a role without the `user` grant, AUTHZ-01) is a state, not an error: it says why and, for a visitor with no
 * organization, offers to check again. A user who is not a member of the organization leads back to the list; a
 * failure of the api offers to try again.
 */
export function UserErrorPage({ failure }: { failure: UsersFailure }) {
  const router = useRouter()
  const reload = () => void router.invalidate()

  if (isForbiddenReason(failure)) {
    return (
      <WorkspaceLayout title={vocabulary.access.title}>
        <NoPermission
          onCheckAgain={reload}
          reason={failure}
          statement={vocabulary.users.forbidden}
          subject={vocabulary.users.subject}
        />
      </WorkspaceLayout>
    )
  }

  return (
    <WorkspaceLayout title={vocabulary.users.title}>
      <p data-testid="user-error" role="alert">
        {failure === 'not-found' ? vocabulary.users.notFound : vocabulary.users.failed}
      </p>
      {failure === 'not-found' ? (
        <Link search={FIRST_PAGE} to="/users">
          {vocabulary.users.back}
        </Link>
      ) : (
        <Button onClick={reload} type="button" variant="outline">
          {vocabulary.access.retry}
        </Button>
      )}
    </WorkspaceLayout>
  )
}
