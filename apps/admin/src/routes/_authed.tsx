import { createFileRoute, type ErrorComponentProps, Link, Outlet, useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { FIRST_PAGE } from '../config/constants'
import { NAVIGATION } from '../config/navigation'
import { vocabulary } from '../config/vocabulary'
import { getSessionFn, requireSession, SignOutButton } from '../features/auth'
import { AdminShell } from '../layouts/admin-shell'

/**
 * The private routes: every route under `_authed/` needs a session. `beforeLoad` reads it on the server (on the first
 * load and on each navigation), and without one leaves for the web's sign-in, which comes back to the page asked for.
 * The context it answers (`user`, `signInUrl`) reaches every child route.
 */
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => requireSession(await getSessionFn({ data: { returnTo: location.href } })),
  component: AuthedLayout,
  errorComponent: SessionError,
})

/** The api failed for a reason other than a missing session: no redirect, and a way to try again. */
function SessionError({ reset }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <div role="alert">
      <p>Não foi possível verificar a sessão.</p>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          reset()
          void router.invalidate()
        }}
      >
        {vocabulary.access.retry}
      </Button>
    </div>
  )
}

/** The shell of the private screens: the brand, the sections of `NAVIGATION` and the signed-in account. */
function AuthedLayout() {
  const { user, signInUrl } = Route.useRouteContext()
  return (
    <AdminShell
      account={
        <>
          <span>{user.name}</span>
          <SignOutButton signInUrl={signInUrl} />
        </>
      }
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
