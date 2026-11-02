import { createFileRoute, redirect } from '@tanstack/react-router'

// The settings area opens on the first entry of its nav.
export const Route = createFileRoute('/_app/$slug/settings/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/$slug/settings/profile', params, replace: true })
  },
})
