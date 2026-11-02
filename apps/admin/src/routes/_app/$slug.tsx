import { createFileRoute, Outlet, useLocation } from '@tanstack/react-router'
import { assertWorkspaceSlug, useLogout } from '../../features/auth'
import { AppShell } from '../../features/shell'

// `$slug` only echoes the session's workspace (ADR-0001 §6): any other slug is not found. No server function or
// query below takes it. Every screen of the workspace renders inside the app shell.
export const Route = createFileRoute('/_app/$slug')({
  beforeLoad: ({ context, params }) => assertWorkspaceSlug(params.slug, context.workspace),
  component: WorkspaceLayout,
})

function WorkspaceLayout() {
  const { user, workspace } = Route.useRouteContext()
  const pathname = useLocation({ select: (location) => location.pathname })
  const { logout } = useLogout()

  return (
    <AppShell onSignOut={logout} pathname={pathname} slug={workspace.slug} user={user}>
      <Outlet />
    </AppShell>
  )
}
