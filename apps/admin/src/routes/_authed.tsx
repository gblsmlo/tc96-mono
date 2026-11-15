import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { getSessionFn, requireSession, SignOutButton } from '../features/auth'

/**
 * The private routes: every route under `_authed/` needs a session. `beforeLoad` reads it on the server (on the first
 * load and on each navigation), and without one leaves for the web's sign-in, which comes back to the page asked for.
 * The context it answers (`user`, `signInUrl`) reaches every child route.
 */
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => requireSession(await getSessionFn({ data: { returnTo: location.href } })),
  component: AuthedLayout,
  errorComponent: () => <p role="alert">Não foi possível verificar a sessão. Tente de novo.</p>,
})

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
        <span style={{ marginLeft: 'auto' }}>{user.name}</span>
        <SignOutButton signInUrl={signInUrl} />
      </header>
      <Outlet />
    </>
  )
}
