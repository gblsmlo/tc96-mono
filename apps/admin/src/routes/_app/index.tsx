import { createFileRoute, redirect } from '@tanstack/react-router'

// `/` has no screen of its own: the root reaches the workspace through `_app`, which has already resolved it.
export const Route = createFileRoute('/_app/')({
  beforeLoad: ({ context }) => {
    throw redirect({ to: '/$slug', params: { slug: context.workspace.slug } })
  },
})
