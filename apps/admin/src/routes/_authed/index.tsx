import { createFileRoute, redirect } from '@tanstack/react-router'
import { FIRST_PAGE } from '../../config/constants'
import { takeReturnToFn } from '../../features/auth'

export const Route = createFileRoute('/_authed/')({
  beforeLoad: async () => {
    const target = await takeReturnToFn()
    if (target) throw redirect({ href: target })
    throw redirect({ to: '/users', search: FIRST_PAGE })
  },
})
