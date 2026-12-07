import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { FIRST_PAGE } from '../../config/constants'
import { NAVIGATION } from '../../config/navigation'
import { vocabulary } from '../../config/vocabulary'
import { authedGuard, SessionAccount, SessionErrorPage } from '../../features/auth'
import { AdminShell } from '../../layouts/admin-shell'

/** The private routes: every route under `_authed/` needs a session, which `authedGuard` checks before each one. */
export const Route = createFileRoute('/_authed')({
  beforeLoad: authedGuard,
  component: AuthedLayout,
  errorComponent: SessionErrorPage,
})

/** The shell of the private screens: the brand, the sections of `NAVIGATION` and the signed-in account. */
function AuthedLayout() {
  const { user, signInUrl } = Route.useRouteContext()
  return (
    <AdminShell
      account={<SessionAccount signInUrl={signInUrl} user={user} />}
      brand={
        <Link className="font-semibold" search={FIRST_PAGE} to="/users">
          {vocabulary.shell.brand}
        </Link>
      }
      navigation={NAVIGATION.map((section) => (
        <Link key={section.to} search={section.search} to={section.to}>
          {section.label}
        </Link>
      ))}
    >
      <Outlet />
    </AdminShell>
  )
}
