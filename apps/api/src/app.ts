import { cors } from '@elysiajs/cors'
import { Elysia, ElysiaCustomStatusResponse } from 'elysia'
import { z } from 'zod'
import type { LogEvent } from '@tc96/observability/runtime'
import { authPlugin } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import { createTaskStore, createUserStore } from '@tc96/database/stores'
import { meModule } from './features/me'
import { tasksModule } from './features/tasks'
import { usersModule } from './features/users'
import { observability } from './utils/observability'
import { apiDocs } from './utils/openapi'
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
 * The api: the domain packages behind HTTP. Each capability is a folder in `features/`, as in the admin and the web,
 * with its controller (`index.ts`, the Elysia module) and its model (`model.ts`); what the features share lives in
 * `utils/`.
 *
 * This is where the ports meet their adapters (ADR-0011): the stores of `@tc96/database/stores` are built here, on the
 * database `index.ts` opened, and handed to each feature's module, which passes them to the use-cases of the domain
 * packages. No feature imports `@tc96/database`.
 */
export const createApiApp = ({ db, auth, log, webUrl }: ApiDeps) => {
  const users = createUserStore(db)
  const tasks = createTaskStore(db)
  return new Elysia()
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
    .use(apiDocs())
    .get('/health', () => ({ status: 'ok' as const }), {
      response: { 200: z.object({ status: z.literal('ok') }) },
      detail: { summary: 'Liveness', operationId: 'getHealth', tags: ['health'], security: [] },
    })
    .use(authPlugin(auth))
    .use(meModule(users, auth))
    .use(usersModule(users, auth))
    .use(tasksModule(tasks, auth))
}

/**
 * The contract a front end reads with Eden, always through `import type` (MONO-03).
 */
export type App = ReturnType<typeof createApiApp>
