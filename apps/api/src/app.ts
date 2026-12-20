import { Elysia, ElysiaCustomStatusResponse } from 'elysia'
import { z } from 'zod'
import type { LogEvent } from '@tc96/observability/runtime'
import { authPlugin, crossOriginPolicy } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import { createMembershipStore, createTaskStore, createUserStore } from '@tc96/database/stores'
import { createTasksUseCases } from '@tc96/tasks'
import { createUsersUseCases } from '@tc96/users'
import { tasksRoutes } from './features/tasks'
import { usersRoutes } from './features/users'
import { observability } from './utils/observability'
import { apiDocs } from './utils/openapi'
import { PROBLEM_CONTENT_TYPE, problem } from './utils/problem'

/**
 * What the api needs from outside, injected by `index.ts` (or by a test): the database, the Better Auth instance built
 * on it, and the origins a browser may call it from (the web's and the admin's, `allowedOriginsFrom`). A test passes
 * PGlite, so the whole app runs in-process.
 */
export type ApiDeps = {
  db: Database
  auth: Auth
  allowedOrigins: readonly string[]
  log?: (event: LogEvent) => void
}

const OWNED_HERE: ReadonlySet<unknown> = new Set([
  'VALIDATION',
  'PARSE',
  'NOT_FOUND',
  'UNKNOWN',
  'INTERNAL_SERVER_ERROR',
])

/**
 * The api: the domain packages behind HTTP. Each capability is a folder in `features/`, as in the admin and the web,
 * with its routes (`<c>.routes.ts`, the Elysia module), its model (`<c>.model.ts`) and its refusal map
 * (`<c>.refusals.ts`); what the features share lives in `utils/`.
 *
 * This is the composition root (ARCH-APP-04): the stores of `@tc96/database/stores` are built here, on the database
 * `index.ts` opened, the use-cases of each domain package are built from them, and each feature's routes receive
 * their use-cases. No feature imports `@tc96/database` or builds a use-case.
 *
 * `crossOriginPolicy` comes before every route, so a route added below, or by a feature, has it without asking: CORS
 * only for `allowedOrigins`, and a mutation from any other `Origin` refused with 403 before its session is read.
 */
export const createApiApp = ({ db, auth, allowedOrigins, log }: ApiDeps) => {
  const users = createUsersUseCases(createUserStore(db, createMembershipStore))
  const tasks = createTasksUseCases(createTaskStore(db))
  return new Elysia()
    .use(observability(log))
    .onRequest(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .use(crossOriginPolicy({ allowedOrigins }))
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
    .use(usersRoutes(users, auth))
    .use(tasksRoutes(tasks, auth))
}

/**
 * The contract a front end reads with Eden, always through `import type`: a front end never bundles the api.
 */
export type App = ReturnType<typeof createApiApp>
