import { PageLayout } from '../../../layouts/page-layout'
import { PlatformUsersList } from '../components/platform-users-list'
import { isPlatformRefused, type PlatformRefused, type PlatformUsersView } from '../lib/platform-users'
import { platformVocabulary } from '../vocabulary'
import { PlatformErrorPage } from './platform-error-page'

/**
 * The platform screen (`/platform`): every user, of any organization, for the platform admin, who bans and unbans
 * them. Anyone else gets the refused state, whatever their role in an organization.
 */
export function PlatformUsersPage({ result }: { result: PlatformUsersView | PlatformRefused }) {
  if (isPlatformRefused(result)) return <PlatformErrorPage failure="refused" />
  return (
    <PageLayout description={platformVocabulary.description} title={platformVocabulary.title}>
      <PlatformUsersList selfId={result.selfId} users={result.users} />
    </PageLayout>
  )
}
