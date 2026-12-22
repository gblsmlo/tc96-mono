import { createLogger, initTracing } from '@tc96/observability/runtime'
import { createApiApp } from './app'
import { allowedOriginsFrom, composeAuth } from './auth-options'
import { assertRowLevelSecurityApplies, createDb } from '@tc96/database'
import { env } from './env'

/**
 * The composition root: the only place that reads the env, opens the database and builds Better
 * Auth on it. Everything below receives `db` and `auth` as arguments.
 */
const logEvent = createLogger({ level: env.LOG_LEVEL, pretty: env.NODE_ENV === 'development' })
const tracing = initTracing({
  serviceName: env.OTEL_SERVICE_NAME ?? 'tc96-api',
  endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
})
const db = createDb(env.DATABASE_URL)
await assertRowLevelSecurityApplies(db)
// The email senders come in here and only here: a real provider is the fourth argument of `composeAuth`
// (see apps/api/README.md). Without one, the log mailer writes each link to the log outside production; in production,
// the api refuses to boot.
const auth = composeAuth(db, env, logEvent)
const app = createApiApp({ db, auth, allowedOrigins: allowedOriginsFrom(env), log: logEvent }).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)

// Flush the spans still queued before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void tracing.shutdown().finally(() => process.exit(0)))
