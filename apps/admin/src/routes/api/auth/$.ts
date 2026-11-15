import { createFileRoute } from '@tanstack/react-router'
import { authProxyHandlers } from '../../../features/auth'

// Better Auth on the admin's own origin: every /api/auth/* request goes to the api, and its Set-Cookie comes back here.
// GET (HEAD falls back to it) and POST are proxied; any other method answers 405 with Allow.
export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: authProxyHandlers },
})
