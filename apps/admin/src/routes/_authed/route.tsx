import { createFileRoute, Outlet, useNavigate } from '@tanstack/react-router'
import { ONBOARDING_PATH } from '../../config/constants'
import { NAVIGATION, SETTINGS_BACK, SETTINGS_NAVIGATION } from '../../config/navigation'
import { authedGuard, SessionErrorPage, SignOutAlert, useSignOut } from '../../features/auth'
import { organizationGuard, useSwitchOrganization } from '../../features/organization'
import { AdminShell } from '../../layouts/admin-shell'

/**
 * The private routes: every route under `_authed/` needs a session, which `authedGuard` checks before each one, and an
 * organization, which `organizationGuard` checks next (someone with none is sent to the onboarding screen).
 */
export const Route = createFileRoute('/_authed')({
  beforeLoad: async (context) => ({ ...(await authedGuard(context)), ...(await organizationGuard(context)) }),
  component: AuthedLayout,
  errorComponent: SessionErrorPage,
})

/** The shell of the private screens: the sections of `NAVIGATION`, the settings, the organizations and the account. */
function AuthedLayout() {
  const { user, signInUrl, organizations, activeOrganizationId } = Route.useRouteContext()
  const { state, signOut } = useSignOut(signInUrl)
  const switchOrganization = useSwitchOrganization()
  const navigate = useNavigate()
  return (
    <AdminShell
      notice={<SignOutAlert state={state} />}
      onSignOut={() => void signOut()}
      organizations={{
        items: organizations,
        activeId: activeOrganizationId,
        onSwitch: (id) => void switchOrganization(id),
        onCreate: () => void navigate({ to: ONBOARDING_PATH }),
      }}
      sections={NAVIGATION}
      settings={{ sections: SETTINGS_NAVIGATION, backTo: SETTINGS_BACK }}
      user={user}
    >
      <Outlet />
    </AdminShell>
  )
}
