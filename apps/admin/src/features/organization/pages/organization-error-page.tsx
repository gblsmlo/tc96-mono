import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type ForbiddenReason, NoPermission } from '../../core'
import { organizationQueries } from '../lib/organization-queries'
import { organizationVocabulary } from '../vocabulary'

type OrganizationErrorPageProps = { screen: 'invitations' | 'members'; failure: ForbiddenReason | 'failed' }

/**
 * An organization screen (the invitations, the members) with nothing to show: a 403 (no active organization, or not
 * a member of it) is a state that says why; a failure of the api offers to try again.
 */
export function OrganizationErrorPage({ screen, failure }: OrganizationErrorPageProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const words = organizationVocabulary[screen]
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: organizationQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (failure !== 'failed') {
    return (
      <WorkspaceLayout title={vocabulary.access.title}>
        <NoPermission onCheckAgain={reload} reason={failure} statement={words.forbidden} subject={words.subject} />
      </WorkspaceLayout>
    )
  }
  return (
    <WorkspaceLayout title={words.title}>
      <p role="alert">{words.failed}</p>
      <Button onClick={reload} type="button" variant="outline">
        {vocabulary.access.retry}
      </Button>
    </WorkspaceLayout>
  )
}
