import { roleCan } from '@tc96/auth-schemas/access'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../core'
import { InvitationsList } from '../components/invitations-list'
import { InviteMemberForm } from '../components/invite-member-form'
import type { InvitationsView } from '../lib/pending-invitations'
import { organizationVocabulary } from '../vocabulary'
import { OrganizationErrorPage } from './organization-error-page'

/**
 * The invitations of the active organization (`/invitations`): the form that invites by email with a role, for a role
 * with `invitation:create`, and the pending invitations, each with a cancel button for a role with
 * `invitation:cancel`. A 403 is the error page.
 */
export function InvitationsPage({ result }: { result: InvitationsView | Forbidden }) {
  if (isForbidden(result)) return <OrganizationErrorPage failure={result.reason} screen="invitations" />
  const { role, invitations } = result
  return (
    <WorkspaceLayout
      description={organizationVocabulary.invitations.description}
      title={organizationVocabulary.invitations.title}
    >
      {role && roleCan(role, 'invitation', 'create') ? <InviteMemberForm /> : null}
      <InvitationsList canCancel={Boolean(role && roleCan(role, 'invitation', 'cancel'))} invitations={invitations} />
    </WorkspaceLayout>
  )
}
