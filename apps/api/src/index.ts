import { createAuth } from '@tc96/auth'
import { createDb } from '@tc96/database'
import { reconcileWorkspaceObjects, sweepExpiredUploads } from '@tc96/documents'
import { initLogging, initTracing } from '@tc96/observability/runtime'
import { createOptionalStorageClient } from '@tc96/storage'
import { createAdapters } from './adapters'
import { createApiApp } from './app'
import { parseEnv } from './env'

/**
 * The composition root: the only place that reads the env, starts logging and tracing, opens the
 * database, builds Better Auth on it and the optional storage client. Everything below receives
 * `db`, `auth` and `storage` as arguments.
 */
const env = parseEnv()
initLogging({ level: env.LOG_LEVEL, pretty: env.NODE_ENV === 'development' })
const tracing = initTracing({
  serviceName: env.OTEL_SERVICE_NAME ?? 'tc96-api',
  endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
})
const db = createDb(env.DATABASE_URL)
// An origin, not a URL: `http://localhost:5000/` and `http://localhost:5000` are the same trusted origin.
const webOrigin = new URL(env.WEB_URL).origin
const adminOrigin = new URL(env.ADMIN_URL).origin
const auth = createAuth(db, {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  cookieDomain: env.AUTH_COOKIE_DOMAIN,
  trustedOrigins: [webOrigin, adminOrigin],
})
// `null` unless all four Cloudflare values are set: the api boots without R2.
const storage = createOptionalStorageClient({
  accountId: env.CLOUDFLARE_ACCOUNT_ID,
  accessKeyId: env.CLOUDFLARE_R2_ACCESS_KEY_ID,
  secretAccessKey: env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  bucket: env.CLOUDFLARE_R2_BUCKET,
})
// One adapter per record type, built here and handed to the routes that need to read or name another package's records.
const adapters = createAdapters()
const app = createApiApp(
  { db, auth, storage, adapters },
  { webOrigin, openapiUi: env.OPENAPI_UI, authProxySecret: env.AUTH_PROXY_SECRET },
).listen(env.PORT)

console.log(`api on http://${app.server?.hostname}:${app.server?.port}`)

// Uploads nobody confirmed (or settled) are cleaned up on a timer, and only while storage is configured: with no
// storage there is no object to delete and no file route to reserve one (ADR-0003).
const SWEEP_INTERVAL_MS = 5 * 60 * 1000
let sweeping: NodeJS.Timeout | undefined
if (storage) {
  // The reconcile reads one page of the bucket's `org/` prefix per run and resumes after it on the next, so a run is
  // bounded and the whole prefix is read over several runs.
  let cursor: string | null = null
  let running = false
  const sweep = async () => {
    // A run that outlasts the interval is not started twice.
    if (running) return
    running = true
    try {
      const { removed, failed } = await sweepExpiredUploads(db, storage, new Date())
      if (removed > 0 || failed > 0) console.log(`upload sweep: removed ${removed}, failed ${failed}`)
    } catch (error) {
      console.error('upload sweep failed', error instanceof Error ? error.name : 'error')
    }
    try {
      const page = await reconcileWorkspaceObjects(db, storage, cursor)
      cursor = page.next
      if (page.deleted > 0 || page.corrected > 0 || page.skipped > 0 || page.failed > 0) {
        console.log(
          `upload reconcile: deleted ${page.deleted}, corrected ${page.corrected}, skipped ${page.skipped}, failed ${page.failed}`,
        )
      }
    } catch (error) {
      console.error('upload reconcile failed', error instanceof Error ? error.name : 'error')
    } finally {
      running = false
    }
  }
  void sweep()
  sweeping = setInterval(() => void sweep(), SWEEP_INTERVAL_MS)
}

// Flush the spans still queued before the process exits.
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    clearInterval(sweeping)
    void tracing.shutdown().finally(() => process.exit(0))
  })
