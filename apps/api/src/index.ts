import { initTracing } from '@tc96/observability/runtime'
import { createApiApp } from './app'
import { createDb } from '@tc96/database'
import { env } from './env'

/**
 * The composition root: the only place that reads the env and opens the database. Everything
 * below receives `db` as an argument.
 */
const tracing = initTracing({
  serviceName: env.OTEL_SERVICE_NAME ?? 'tc96-api',
  endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
})
const app = createApiApp({ db: createDb(env.DATABASE_URL) }).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)

// Flush the spans still queued before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void tracing.shutdown().finally(() => process.exit(0)))
