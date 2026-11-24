import { createFileRoute, redirect } from '@tanstack/react-router'
import { takeReturnToFn } from '../../features/auth'

export const Route = createFileRoute('/_authed/')({
  beforeLoad: async () => {
    const target = await takeReturnToFn()
    if (target) throw redirect({ href: target })
    throw redirect({ to: '/users', search: { limit: 20, offset: 0 } })
  },
})
