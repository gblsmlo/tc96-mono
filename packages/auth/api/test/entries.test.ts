import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of `api`: the source imports its own files by a relative path, `elysia`, `zod` and
 * `@tc96/auth-schemas/errors` (the `FORBIDDEN_ORIGIN` code of `crossOriginPolicy`) as values, and `@tc96/auth-config` and `@tc96/auth-schemas/access` (the `Permission` of the macro, AUTHZ-01)
 * only as types (`import type`): the consumer's Better Auth instance comes in as an argument, so `config` never
 * reaches the bundle. No other package of
 * the family, nothing else.
 */
checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: ['@tc96/auth-schemas/errors', 'elysia', 'zod'],
      types: ['@tc96/auth-config', '@tc96/auth-schemas/access'],
      // The runtime values, as the README documents them: a new export lands here on purpose.
      publicApi: [
        'FORBIDDEN_REASONS',
        'PROBLEM_CONTENT_TYPE',
        'authPlugin',
        'crossOriginPolicy',
        'forbiddenOriginProblem',
        'forbiddenOriginProblemSchema',
        'forbiddenProblem',
        'forbiddenProblemSchema',
        'unauthorizedProblem',
        'unauthorizedProblemSchema',
      ],
      // The libraries the code runs on and the family's error codes: `Auth` is a type, and Better Auth is reached only
      // through the instance the consumer passes in.
      bundled: ['@tc96/auth-schemas/errors', 'elysia', 'zod'],
      refuses: {
        code: [
          `import type { Auth } from '@tc96/auth-config'`,
          `import { Elysia } from 'elysia'`,
          `import { z } from 'zod'`,
          `import type { BetterAuthOptions } from 'better-auth'`,
          `import { APIError } from 'better-auth/api'`,
          `export * from './auth-plugin'`,
          `import { createAuth } from '@tc96/auth-config'`,
          `import { users } from '@tc96/database/schemas'`,
          `import type { signInInput } from '@tc96/auth-schemas/validators'`,
          `import type { AuthForms } from '@tc96/auth-forms'`,
          `import { eq } from 'drizzle-orm'`,
          `import '../test/schema'`,
          `export * from './../test/db'`,
          `const lazy = () => import('@elysia/eden')`,
        ],
        offenders: [
          'type better-auth',
          'better-auth/api',
          '@tc96/auth-config',
          '@tc96/database/schemas',
          'type @tc96/auth-schemas/validators',
          'type @tc96/auth-forms',
          'drizzle-orm',
          './../test/db',
          '../test/schema',
          '@elysia/eden',
        ],
      },
    },
  },
})
