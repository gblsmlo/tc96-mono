import { cors } from '@elysia/cors'
import { openapi } from '@elysia/openapi'
import { Elysia, ElysiaCustomStatusResponse, NotFoundError, ParseError, ValidationError } from 'elysia'
import { z } from 'zod'
import type { LogEvent } from '@tc96/observability/runtime'
import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import type { StorageClient } from '@tc96/storage'
import type { Adapters } from './adapters'
import { activityModule } from './modules/activity'
import { agendaModule } from './modules/agenda'
import { documentsModule } from './modules/documents'
import { meModule } from './modules/me'
import { membersModule } from './modules/members'
import { notesModule } from './modules/notes'
import { recordLinksModule } from './modules/record-links'
import { savedViewsModule } from './modules/saved-views'
import { tagsModule } from './modules/tags'
import { tasksModule } from './modules/tasks'
import { usersModule } from './modules/users'
import { workspacesModule } from './modules/workspaces'
import { authPlugin, type PeerAddress } from './utils/auth'
import { observability } from './utils/observability'
import { issuePath, PROBLEM_CONTENT_TYPE, problem } from './utils/problem'

/**
 * What the api needs from outside, injected by `index.ts` (or by a test): the database and the
 * Better Auth instance built on it. A test passes PGlite, so the whole app runs in-process.
 */
export type ApiDeps = {
  db: Database
  auth: Auth
  /** `null` when the R2 variables are not all set: the api boots, and the file routes answer 503. */
  storage: StorageClient | null
  /** One adapter per record type: what the cross-cutting routes ask of the domain packages (ADR-0002 §5). */
  adapters: Adapters
  log?: (event: LogEvent) => void
}

/**
 * Edge config, not a dependency: the one origin CORS allows with credentials (`new URL(WEB_URL).origin`), and whether
 * the OpenAPI UI is served. The UI loads a CDN script with no SRI, so it is off unless the env enables it; the
 * document at `/openapi/json` is always served.
 */
export type ApiConfig = {
  webOrigin: string
  openapiUi?: boolean
  /** `AUTH_PROXY_SECRET`: the admin's secret for the client address it forwards. Absent, that address is never trusted. */
  authProxySecret?: string
  /** The connecting peer's address. Defaults to `server.requestIP`; an `app.handle` test has no server and injects one. */
  peerAddress?: PeerAddress
}

/**
 * The api: the domain packages behind HTTP, laid out as Elysia suggests. Each feature is a folder
 * in `modules/` with its controller (`index.ts`), service (`service.ts`) and model (`model.ts`);
 * what the modules share lives in `utils/`. The database comes from `@tc96/database`.
 */
export const createApiApp = (
  { db, auth, storage, adapters, log }: ApiDeps,
  { webOrigin, openapiUi = false, authProxySecret, peerAddress }: ApiConfig,
) =>
  new Elysia()
    .use(observability(log))
    // Before cors, so a preflight answered in `onRequest` carries it too: every response is `no-store` (HTTP-CACHE-02).
    .onRequest(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    // Exactly the web's origin, with credentials; never `*` (ADR-0004). The admin calls from its server, not a browser.
    .use(cors({ origin: [webOrigin], credentials: true }))
    .use(
      openapi({
        // No provider, no UI: only `/openapi/json` (ASVS 14.2.3; its CDN script has no SRI).
        provider: openapiUi ? 'scalar' : null,
        // Pinned instead of `latest` when it is on.
        scalar: { version: '1.76.4' },
        documentation: {
          info: { title: 'tc96 api', version: '0.0.0' },
          components: {
            securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' } },
          },
        },
      }),
    )
    .onError(({ error, set, status }) => {
      // A status thrown on purpose keeps the answer it carries.
      if (error instanceof ElysiaCustomStatusResponse) return
      set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      // By class, never by `code`: a foreign error may carry any `code` of its own, `'VALIDATION'` included.
      if (error instanceof ValidationError)
        return status(
          422,
          problem(422, 'Invalid request', {
            errors: error.all.map((issue) => ({
              path: 'path' in issue ? issuePath(issue.path) : [],
              // Fixed text: a Zod or TypeBox message may carry a key the client sent (`unrecognized_keys`).
              message: 'Invalid value',
            })),
          }),
        )
      if (error instanceof ParseError) {
        // Elysia wraps whatever a parse hook throws: the 401 of `authPlugin`'s hook arrives as the `cause`.
        const cause = error.cause
        if (cause instanceof ElysiaCustomStatusResponse) return cause
        return status(400, problem(400, 'Malformed request body'))
      }
      if (error instanceof NotFoundError) return status(404, problem(404, 'Route not found'))
      // Every other error (an S3 `AccessDenied`, a SQLSTATE, `ECONNREFUSED`): a generic 500 that never echoes the
      // error's message (OWASP ASVS 7.4.1).
      return status(500, problem(500, 'Internal server error'))
    })
    .onAfterHandle({ as: 'global' }, ({ responseValue, set }) => {
      if (responseValue instanceof ElysiaCustomStatusResponse && responseValue.code >= 400)
        set.headers['content-type'] = PROBLEM_CONTENT_TYPE
    })
    .get('/health', () => ({ status: 'ok' as const }), {
      response: { 200: z.object({ status: z.literal('ok') }) },
      detail: { summary: 'Liveness', operationId: 'getHealth', tags: ['health'] },
    })
    .use(authPlugin(auth, { proxySecret: authProxySecret, peerAddress }))
    .use(meModule(db, auth))
    .use(workspacesModule(db, auth))
    .use(membersModule(db, auth))
    .use(agendaModule(db, auth, adapters))
    .use(notesModule(db, auth))
    .use(documentsModule(db, auth, storage))
    .use(tasksModule(db, auth, adapters))
    .use(activityModule(db, auth, adapters))
    .use(tagsModule(db, auth, adapters))
    .use(recordLinksModule(db, auth, adapters))
    .use(savedViewsModule(db, auth))
    .use(usersModule(db, auth))

/**
 * The contract a front end reads with Eden, always through `import type` (MONO-03).
 */
export type App = ReturnType<typeof createApiApp>
