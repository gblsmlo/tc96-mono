import { createFileRoute, Outlet } from '@tanstack/react-router'
import { NAVIGATION, SETTINGS_BACK, SETTINGS_NAVIGATION } from '../../config/navigation'
import { getSessionFn, requireSession, SessionErrorPage, SignOutAlert, useSignOut } from '../../features/auth'
import { AdminShell } from '../../layouts/admin-shell'

/**
 * The private routes: every route under `_authed/` needs a session. `beforeLoad` reads it on the server (on the first
 * load and on each navigation), and without one leaves for the web's sign-in, which comes back to the page asked for.
 * The context it answers (`user`, `signInUrl`) reaches every child route.
 */
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => requireSession(await getSessionFn({ data: { returnTo: location.href } })),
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
