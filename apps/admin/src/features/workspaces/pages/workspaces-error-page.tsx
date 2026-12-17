import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import { PageLayout } from '../../../layouts/page-layout'
import { type ForbiddenReason, NoPermission } from '../../core'
import { workspacesQueries } from '../lib/workspaces-queries'
import { workspacesVocabulary } from '../vocabulary'

/**
 * The workspaces screen with nothing to show: a 403 (no active organization, or not a member of it) is a state that
 * says why; a failure of the api offers to try again.
 */
export function WorkspacesErrorPage({ failure }: { failure: ForbiddenReason | 'failed' }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: workspacesQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (failure !== 'failed') {
    return (
      <PageLayout title={vocabulary.access.title}>
        <NoPermission
          onCheckAgain={reload}
          reason={failure}
          statement={workspacesVocabulary.forbidden}
          subject={workspacesVocabulary.subject}
        />
      </PageLayout>
    )
  }
  return (
    <PageLayout title={workspacesVocabulary.title}>
      <p role="alert">{workspacesVocabulary.failed}</p>
      <Button onClick={reload} type="button" variant="outline">
        {vocabulary.access.retry}
      </Button>
    </PageLayout>
  )
}
