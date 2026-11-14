import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of ADR-0003 for `config`: the source imports its own files by a relative path, `better-auth`
 * (and its subpaths) and `zod` as values, and `drizzle-orm` and `@tc96/auth-schemas/tables` only as types
 * (`import type`): the consumer's client and schema come in as arguments, so neither reaches the bundle. No other
 * package of the family, nothing else.
 */
checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: ['better-auth', 'better-auth/*', 'zod'],
      types: ['drizzle-orm', 'drizzle-orm/*', '@tc96/auth-schemas/tables'],
      // The runtime values, as the README documents them (`AuthOptions`, `Auth` and `AuthSession` are types, pinned by
      // tsc): a new export lands here on purpose. `authClientEnv` left for `@tc96/auth-schemas/env` (T49).
      publicApi: ['authEnv', 'createAuth'],
      // The libraries the code runs on; the types (drizzle-orm, @tc96/auth-schemas) are erased.
      bundled: ['better-auth/adapters/drizzle', 'better-auth/minimal', 'better-auth/plugins/organization', 'zod'],
      refuses: {
        code: [
          `import type { PgDatabase } from 'drizzle-orm/pg-core'`,
          `import type { AuthSchema } from '@tc96/auth-schemas/tables'`,
          `import { betterAuth } from 'better-auth/minimal'`,
          `import { organization, type OrganizationOptions } from 'better-auth/plugins/organization'`,
          `import { z } from 'zod'`,
          `export * from './create-auth'`,
          `import { eq } from 'drizzle-orm'`,
          `import { drizzle } from 'drizzle-orm/pglite'`,
          `import { authSchema } from '@tc96/auth-schemas/tables'`,
          `import type { signInInput } from '@tc96/auth-schemas/validators'`,
          `import type { App } from '@tc96/auth-api'`,
          `import '../test/schema'`,
          `export * from './../test/db'`,
          `const lazy = () => import('elysia')`,
        ],
        offenders: [
          'drizzle-orm',
          'drizzle-orm/pglite',
          '@tc96/auth-schemas/tables',
          'type @tc96/auth-schemas/validators',
          'type @tc96/auth-api',
          './../test/db',
          '../test/schema',
          'elysia',
        ],
      },
    },
  },
})
