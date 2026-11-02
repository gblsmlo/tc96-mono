import { createFileRoute } from '@tanstack/react-router'
import { proxyAuthRequest } from '../../features/auth'
import { serverEnv } from '../../features/core'

// Better Auth's paths on the admin's own host, relayed to the api: the session cookie is set for this host.
const relay = ({ request }: { request: Request }) => proxyAuthRequest(request, { apiUrl: serverEnv().API_URL, fetch })

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: relay, POST: relay, PUT: relay, PATCH: relay, DELETE: relay, OPTIONS: relay } },
})
