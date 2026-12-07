import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { FIRST_PAGE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type ForbiddenReason, NoPermission } from '../../core'
import { usersQueries } from '../lib/users-queries'
import { usersVocabulary } from '../vocabulary'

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
  const queryClient = useQueryClient()
  // Not `router.invalidate()` alone: the loader would serve the cached 403 again while the query is fresh.
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: usersQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (isForbiddenReason(failure)) {
    return (
      <WorkspaceLayout title={vocabulary.access.title}>
        <NoPermission
          onCheckAgain={reload}
          reason={failure}
          statement={usersVocabulary.forbidden}
          subject={usersVocabulary.subject}
        />
      </WorkspaceLayout>
    )
  }

  return (
    <WorkspaceLayout title={usersVocabulary.title}>
      <p data-testid="user-error" role="alert">
        {failure === 'not-found' ? usersVocabulary.notFound : usersVocabulary.failed}
      </p>
      {failure === 'not-found' ? (
        <Link search={FIRST_PAGE} to="/users">
          {usersVocabulary.back}
        </Link>
      ) : (
        <Button onClick={reload} type="button" variant="outline">
          {vocabulary.access.retry}
        </Button>
      )}
    </WorkspaceLayout>
  )
}
