import { roleCan } from '@tc96/auth-schemas/access'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../core'
import { MembersList } from '../components/members-list'
import type { MembersView } from '../lib/organization-members'
import { organizationVocabulary } from '../vocabulary'
import { OrganizationErrorPage } from './organization-error-page'

/**
 * The members of the active organization and their roles (`/members`): changing a role for a role with
 * `member:update`, removing for one with `member:delete`. A 403 is the error page.
 */
export function MembersPage({ result }: { result: MembersView | Forbidden }) {
  if (isForbidden(result)) return <OrganizationErrorPage failure={result.reason} screen="members" />
  const role = result.self?.role ?? null
  return (
    <WorkspaceLayout
      description={organizationVocabulary.members.description}
      title={organizationVocabulary.members.title}
    >
      <MembersList
        canRemove={Boolean(role && roleCan(role, 'member', 'delete'))}
        canUpdate={Boolean(role && roleCan(role, 'member', 'update'))}
        members={result.members}
        selfId={result.self?.id ?? null}
      />
    </WorkspaceLayout>
  )
}
