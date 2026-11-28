import { createFileRoute, type ErrorComponentProps, Link, Outlet, useRouter } from '@tanstack/react-router'
import { Button } from '@tc96/ui/button'
import { getSessionFn, requireSession, SignOutButton } from '../features/auth'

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
        Tentar de novo
      </Button>
    </div>
  )
}

function AuthedLayout() {
  const { user, signInUrl } = Route.useRouteContext()
  return (
    <>
      <header
        style={{
          borderBottom: '1px solid #ddd',
          marginBottom: 16,
          paddingBottom: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Link to="/users" search={{ limit: 20, offset: 0 }}>
          tc96
        </Link>
        <Link to="/tasks" search={{ limit: 20, offset: 0 }}>
          Tasks
        </Link>
        <span style={{ marginLeft: 'auto' }}>{user.name}</span>
        <SignOutButton signInUrl={signInUrl} />
      </header>
      <Outlet />
    </>
  )
}
