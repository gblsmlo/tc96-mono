import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '../../../../features/shell'

export const Route = createFileRoute('/_app/$slug/settings/profile')({
  component: Profile,
})

function Profile() {
  const { user } = Route.useRouteContext()
  return <ProfilePage user={user} />
}
