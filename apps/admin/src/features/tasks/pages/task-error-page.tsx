import { useQueryClient } from '@tanstack/react-query'
import { Link, useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { FIRST_PAGE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type ForbiddenReason, NoPermission } from '../../core'
import { tasksQueries } from '../lib/tasks-queries'
import { tasksVocabulary } from '../vocabulary'

/** Why a tasks screen has nothing to show: a 403 of the api (with its reason), a task that is not there, or a failure. */
export type TasksFailure = ForbiddenReason | 'not-found' | 'failed'

const isForbiddenReason = (failure: TasksFailure): failure is ForbiddenReason =>
  failure === 'no-organization' || failure === 'missing-permission' || failure === 'unknown'

/**
 * The screen of a tasks request that gave nothing to show, inside the workspace layout, with the one way out that
 * fits. A 403 says why and, for a visitor with no organization, offers to check again; a task that is not of the
 * organization leads back to the list; a failure of the api offers to try again.
 */
export function TaskErrorPage({ failure }: { failure: TasksFailure }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  // Not `router.invalidate()` alone: the loader would serve the cached 403 again while the query is fresh.
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: tasksQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (isForbiddenReason(failure)) {
    return (
      <WorkspaceLayout title={vocabulary.access.title}>
        <NoPermission
          onCheckAgain={reload}
          reason={failure}
          statement={tasksVocabulary.forbidden}
          subject={tasksVocabulary.subject}
        />
      </WorkspaceLayout>
    )
  }

  return (
    <WorkspaceLayout title={tasksVocabulary.title}>
      <p data-testid="task-error" role="alert">
        {failure === 'not-found' ? tasksVocabulary.notFound : tasksVocabulary.failed}
      </p>
      {failure === 'not-found' ? (
        <Link search={FIRST_PAGE} to="/tasks">
          {tasksVocabulary.back}
        </Link>
      ) : (
        <Button onClick={reload} type="button" variant="outline">
          {vocabulary.access.retry}
        </Button>
      )}
    </WorkspaceLayout>
  )
}
