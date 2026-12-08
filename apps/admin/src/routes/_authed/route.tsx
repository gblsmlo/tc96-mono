import { createFileRoute, Outlet } from '@tanstack/react-router'
import { NAVIGATION, SETTINGS_BACK, SETTINGS_NAVIGATION } from '../../config/navigation'
import { authedGuard, SessionErrorPage, SignOutAlert, useSignOut } from '../../features/auth'
import { AdminShell } from '../../layouts/admin-shell'

/** The private routes: every route under `_authed/` needs a session, which `authedGuard` checks before each one. */
export const Route = createFileRoute('/_authed')({
  beforeLoad: authedGuard,
  component: AuthedLayout,
  errorComponent: SessionErrorPage,
})

/** The shell of the private screens: the sections of `NAVIGATION`, the settings and the signed-in account. */
function AuthedLayout() {
  const { user, signInUrl } = Route.useRouteContext()
  const { state, signOut } = useSignOut(signInUrl)
  return (
    <AdminShell
      notice={<SignOutAlert state={state} />}
      onSignOut={() => void signOut()}
      sections={NAVIGATION}
      settings={{ sections: SETTINGS_NAVIGATION, backTo: SETTINGS_BACK }}
      user={user}
    >
      <Outlet />
    </AdminShell>
  )
}
