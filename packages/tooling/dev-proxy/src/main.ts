import { createEnv } from '@tc96/env'
import { z } from 'zod'
import { createEdgeProxy } from './proxy'
import { edgeRoutes } from './routes'

const env = createEnv({
  APP_DOMAIN: z.string().min(1).default('tc96.localhost'),
  EDGE_PORT: z.coerce.number().int().positive().default(80),
  WEB_UPSTREAM: z.url().default('http://localhost:3000'),
  ADMIN_UPSTREAM: z.url().default('http://localhost:4000'),
  API_UPSTREAM: z.url().default('http://localhost:3001'),
})

const routes = edgeRoutes(env.APP_DOMAIN, {
  web: env.WEB_UPSTREAM,
  admin: env.ADMIN_UPSTREAM,
  api: env.API_UPSTREAM,
})
const proxy = createEdgeProxy(routes)

try {
  Bun.serve({ port: env.EDGE_PORT, fetch: proxy.fetch, websocket: proxy.websocket })
} catch (error) {
  if ((error as { code?: string }).code !== 'EADDRINUSE') throw error
  console.error(`Port ${env.EDGE_PORT} is taken: set EDGE_PORT to a free port.`)
  process.exit(1)
}

const port = env.EDGE_PORT === 80 ? '' : `:${env.EDGE_PORT}`
for (const [host, upstream] of routes) console.log(`http://${host}${port} → ${upstream}`)
