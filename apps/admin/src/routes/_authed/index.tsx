import { createFileRoute, redirect } from '@tanstack/react-router'
import { FIRST_PAGE } from '../../config/constants'

export const Route = createFileRoute('/_authed/')({
  beforeLoad: () => {
    throw redirect({ to: '/users', search: FIRST_PAGE })
  },
})
