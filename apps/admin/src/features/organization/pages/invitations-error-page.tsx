import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type ForbiddenReason, NoPermission } from '../../core'
import { organizationQueries } from '../lib/organization-queries'
import { organizationVocabulary } from '../vocabulary'

/**
 * The invitations screen with nothing to show: a 403 (no active organization, or not a member of it) is a state that
 * says why; a failure of the api offers to try again.
 */
export function InvitationsErrorPage({ failure }: { failure: ForbiddenReason | 'failed' }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const reload = async () => {
    await queryClient.invalidateQueries({ queryKey: organizationQueries.all, refetchType: 'none' })
    await router.invalidate()
  }

  if (failure !== 'failed') {
    return (
      <WorkspaceLayout title={vocabulary.access.title}>
        <NoPermission
          onCheckAgain={reload}
          reason={failure}
          statement={organizationVocabulary.invite.forbidden}
          subject={organizationVocabulary.invitations.subject}
        />
      </WorkspaceLayout>
    )
  }
  return (
    <WorkspaceLayout title={organizationVocabulary.invitations.title}>
      <p role="alert">{organizationVocabulary.invitations.failed}</p>
      <Button onClick={reload} type="button" variant="outline">
        {vocabulary.access.retry}
      </Button>
    </WorkspaceLayout>
  )
}
