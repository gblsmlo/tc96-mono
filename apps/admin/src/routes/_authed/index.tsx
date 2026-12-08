import { createFileRoute } from '@tanstack/react-router'
import { homeGuard } from '../../features/auth'

export const Route = createFileRoute('/_authed/')({
  beforeLoad: homeGuard,
})
