import { createFileRoute } from '@tanstack/react-router'
import { getRequestIP } from '@tanstack/react-start/server'
import { proxyAuthRequest } from '../../features/auth'
import { serverEnv } from '../../features/core/server'

// Better Auth's paths on the admin's own host, relayed to the api: the session cookie is set for this host. The client
// address is the connecting peer: `getRequestIP()` ignores `x-forwarded-for` unless asked, and nothing a browser sends
// reaches the api as an address. A peer the runtime cannot name shares one rate-limit bucket, `unknown`.
const relay = ({ request }: { request: Request }) => {
  const env = serverEnv()
  return proxyAuthRequest(request, {
    apiUrl: env.API_URL,
    fetch,
    clientAddress: getRequestIP() ?? 'unknown',
    proxySecret: env.AUTH_PROXY_SECRET,
  })
}

export const Route = createFileRoute('/api/auth/$')({
  server: { handlers: { GET: relay, POST: relay, PUT: relay, PATCH: relay, DELETE: relay, OPTIONS: relay } },
})
