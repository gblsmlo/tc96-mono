import { createAuth } from '@tc96/auth-config'
import { initTracing, logEvent } from '@tc96/observability/runtime'
import { createApiApp } from './app'
import { authOptionsFrom } from './auth-options'
import { createDb } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { env } from './env'
import { devMailer } from './utils/mail/log-mailer'

/**
 * The composition root: the only place that reads the env, opens the database and builds Better
 * Auth on it. Everything below receives `db` and `auth` as arguments.
 */
const tracing = initTracing({
  serviceName: env.OTEL_SERVICE_NAME ?? 'tc96-api',
  endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
})
const db = createDb(env.DATABASE_URL)
// The email senders (AUTH-03), composed here and only here. Outside production, the log mailer writes each link to
// the log; in production, none and a warning, until a provider is wired in this spot (see the README).
const mail = devMailer(env, logEvent)
const auth = createAuth(db, { schema, ...authOptionsFrom(env), ...mail })
const app = createApiApp({ db, auth, webUrl: env.WEB_URL }).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)

// Flush the spans still queued before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void tracing.shutdown().finally(() => process.exit(0)))
