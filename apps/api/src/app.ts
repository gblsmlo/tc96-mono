import { cors } from '@elysia/cors'
import { openapi } from '@elysia/openapi'
import { Elysia, ElysiaCustomStatusResponse } from 'elysia'
import { z } from 'zod'
import type { LogEvent } from '@tc96/observability/runtime'
import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import type { StorageClient } from '@tc96/storage'
import { agendaModule } from './modules/agenda'
import { documentsModule } from './modules/documents'
import { meModule } from './modules/me'
import { membersModule } from './modules/members'
import { notesModule } from './modules/notes'
import { tasksModule } from './modules/tasks'
import { usersModule } from './modules/users'
import { workspacesModule } from './modules/workspaces'
import { authPlugin } from './utils/auth'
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
  log?: (event: LogEvent) => void
}

/** Edge config, not a dependency: the one origin CORS allows with credentials (`new URL(WEB_URL).origin`). */
export type ApiConfig = { webOrigin: string }

/**
 * The api: the domain packages behind HTTP, laid out as Elysia suggests. Each feature is a folder
 * in `modules/` with its controller (`index.ts`), service (`service.ts`) and model (`model.ts`);
 * what the modules share lives in `utils/`. The database comes from `@tc96/database`.
 */
export const createApiApp = ({ db, auth, storage, log }: ApiDeps, { webOrigin }: ApiConfig) =>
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
        // The UI loads from a CDN on the api's origin: pin the version instead of `latest` (ASVS 14.2.3).
        scalar: { version: '1.76.4' },
        documentation: {
          info: { title: 'tc96 api', version: '0.0.0' },
          components: {
            securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' } },
          },
        },
      }),
    )
    .onError(({ code, error, set, status }) => {
      // A status thrown on purpose keeps the answer it carries.
      if (error instanceof ElysiaCustomStatusResponse) return
      set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      switch (code) {
        case 'VALIDATION':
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
        case 'PARSE':
          return status(400, problem(400, 'Malformed request body'))
        case 'NOT_FOUND':
          return status(404, problem(404, 'Route not found'))
        // Every other error, whatever `code` it carries of its own (an S3 `AccessDenied`, a SQLSTATE, `ECONNREFUSED`):
        // a generic 500 that never echoes the error's message (OWASP ASVS 7.4.1).
        default:
          return status(500, problem(500, 'Internal server error'))
      }
    })
    .onAfterHandle({ as: 'global' }, ({ responseValue, set }) => {
      if (responseValue instanceof ElysiaCustomStatusResponse && responseValue.code >= 400)
        set.headers['content-type'] = PROBLEM_CONTENT_TYPE
    })
    .get('/health', () => ({ status: 'ok' as const }), {
      response: { 200: z.object({ status: z.literal('ok') }) },
      detail: { summary: 'Liveness', operationId: 'getHealth', tags: ['health'] },
    })
    .use(authPlugin(auth))
    .use(meModule(db, auth))
    .use(workspacesModule(db, auth))
    .use(membersModule(db, auth))
    .use(agendaModule(db, auth))
    .use(notesModule(db, auth))
    .use(documentsModule(db, auth, storage))
    .use(tasksModule(db, auth))
    .use(usersModule(db, auth))

/**
 * The contract a front end reads with Eden, always through `import type` (MONO-03).
 */
export type App = ReturnType<typeof createApiApp>
