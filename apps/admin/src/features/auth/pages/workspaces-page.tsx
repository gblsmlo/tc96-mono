import { roleCan } from '@tc96/auth-schemas/access'
import { PageLayout } from '../../../layouts/page-layout'
import { type Forbidden, isForbidden } from '../../core'
import { WorkspaceCard, type WorkspaceGrants } from '../components/workspace-card'
import { WorkspaceCreateForm } from '../components/workspace-create-form'
import type { WorkspacesView } from '../lib/workspaces-view'
import { workspacesVocabulary } from '../vocabulary'
import { WorkspacesErrorPage } from './workspaces-error-page'

/**
 * The workspaces of the active organization (`/workspaces`): creating one for a role with `team:create`, renaming and
 * deleting with `team:update` and `team:delete`, putting a person in one with `member:update` and taking one out
 * with `member:delete`, as Better Auth asks. A 403 is the error page.
 */
export function WorkspacesPage({ result }: { result: WorkspacesView | Forbidden }) {
  if (isForbidden(result)) return <WorkspacesErrorPage failure={result.reason} />
  const { role, userId } = result.self
  const can: WorkspaceGrants = {
    rename: Boolean(role && roleCan(role, 'team', 'update')),
    delete: Boolean(role && roleCan(role, 'team', 'delete')),
    addMember: Boolean(role && roleCan(role, 'member', 'update')),
    removeMember: Boolean(role && roleCan(role, 'member', 'delete')),
  }
  return (
    <PageLayout description={workspacesVocabulary.description} title={workspacesVocabulary.title}>
      {role && roleCan(role, 'team', 'create') ? <WorkspaceCreateForm /> : null}
      {result.workspaces.length === 0 ? <p>{workspacesVocabulary.empty}</p> : null}
      {result.workspaces.map((workspace) => (
        <WorkspaceCard can={can} key={workspace.id} people={result.people} selfId={userId} workspace={workspace} />
      ))}
    </PageLayout>
  )
}
