import { createFileRoute } from '@tanstack/react-router'
import { NoAccessPage } from '../features/workspaces'

// No loader and no guard: the page shows no workspace data, and the user may only leave.
export const Route = createFileRoute('/no-access')({
  component: () => <NoAccessPage />,
})
