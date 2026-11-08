import { createAuth } from '@tc96/core-auth-config'
import { initTracing } from '@tc96/observability/runtime'
import { createApiApp } from './app'
import { createDb } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { env } from './env'

/**
 * The composition root: the only place that reads the env, opens the database and builds Better
 * Auth on it. Everything below receives `db` and `auth` as arguments.
 */
const tracing = initTracing({
  serviceName: env.OTEL_SERVICE_NAME ?? 'tc96-api',
  endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
})
const db = createDb(env.DATABASE_URL)
const auth = createAuth(db, {
  schema,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.WEB_URL],
})
const app = createApiApp({ db, auth, webUrl: env.WEB_URL }).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)

// Flush the spans still queued before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void tracing.shutdown().finally(() => process.exit(0)))
