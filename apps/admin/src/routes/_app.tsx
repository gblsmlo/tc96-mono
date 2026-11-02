import { createFileRoute, Outlet } from '@tanstack/react-router'
import { getAppContextFn } from '../features/auth'
import { unwrap } from '../features/core'

// The guard of every screen of the app: signed in, with a ready workspace. It sends the user to login,
// onboarding or no-access, and gives the routes below `{ user, workspace, role }`.
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => unwrap(await getAppContextFn({ data: { path: location.href } })),
  component: Outlet,
})
