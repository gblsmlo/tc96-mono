import { createFileRoute } from '@tanstack/react-router'
import { proxyToApi } from '../../../features/auth'

// Better Auth on the admin's own origin: every /api/auth/* request goes to the api, and its Set-Cookie comes back here.
export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: proxyToApi, POST: proxyToApi } },
})
