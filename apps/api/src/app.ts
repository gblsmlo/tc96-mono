import { cors } from '@elysiajs/cors'
import { Elysia, ElysiaCustomStatusResponse } from 'elysia'
import { z } from 'zod'
import type { LogEvent } from '@tc96/observability/runtime'
import { authPlugin } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import { meModule } from './modules/me'
import { tasksModule } from './modules/tasks'
import { usersModule } from './modules/users'
import { observability } from './utils/observability'
import { PROBLEM_CONTENT_TYPE, problem } from './utils/problem'

/**
 * What the api needs from outside, injected by `index.ts` (or by a test): the database and the
 * Better Auth instance built on it. A test passes PGlite, so the whole app runs in-process.
 */
export type ApiDeps = { db: Database; auth: Auth; log?: (event: LogEvent) => void; webUrl?: string }

const OWNED_HERE: ReadonlySet<unknown> = new Set([
  'VALIDATION',
  'PARSE',
  'NOT_FOUND',
  'UNKNOWN',
  'INTERNAL_SERVER_ERROR',
])

/**
 * The api: the domain packages behind HTTP, laid out as Elysia suggests. Each feature is a folder
 * in `modules/` with its controller (`index.ts`), service (`service.ts`) and model (`model.ts`);
 * what the modules share lives in `utils/`. The database comes from `@tc96/database`.
 */
export const createApiApp = ({ db, auth, log, webUrl }: ApiDeps) =>
  new Elysia()
    .use(cors({ origin: webUrl ?? false, credentials: true }))
    .use(observability(log))
    .onRequest(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .onError(({ code, error, set, status }) => {
      if (OWNED_HERE.has(code)) set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      switch (code) {
        case 'VALIDATION':
          return status(
            422,
            problem(422, 'Invalid request', {
              errors: error.all.map((issue) => ({
                path: 'path' in issue ? String(issue.path) : '',
                message: issue.summary ?? ('message' in issue ? String(issue.message) : ''),
              })),
            }),
          )
        case 'PARSE':
          return status(400, problem(400, 'Malformed request body'))
        case 'NOT_FOUND':
          return status(404, problem(404, 'Route not found'))
        case 'UNKNOWN':
        case 'INTERNAL_SERVER_ERROR':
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
    .use(usersModule(db, auth))
    .use(tasksModule(db, auth))

/**
 * The contract a front end reads with Eden, always through `import type` (MONO-03).
 */
export type App = ReturnType<typeof createApiApp>
