import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of `config`: the source imports its own files by a relative path, `better-auth`
 * (and its subpaths), its server plugin for native apps (`@better-auth/expo`), the family's contract (`@tc96/auth-schemas/access`, `/errors` and `/validators`) and `zod` as
 * values, and
 * `drizzle-orm` and `@tc96/database/schemas` only as types (`AuthTables`, `import type`): the consumer's client and
 * schema come in as arguments, so neither reaches the bundle. No other package of the family, nothing else.
 */
checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: [
        'better-auth',
        'better-auth/*',
        '@better-auth/expo',
        '@tc96/auth-schemas/access',
        '@tc96/auth-schemas/errors',
        '@tc96/auth-schemas/validators',
        'zod',
      ],
      types: ['drizzle-orm', 'drizzle-orm/*', '@tc96/database/schemas'],
      // The runtime values, as the README documents them (`AuthOptions`, `Auth` and `AuthSession` are types, pinned by
      // tsc): a new export lands here on purpose. `authClientEnv` left for `@tc96/auth-schemas/env` (T49).
      // `accessControl` and `accessRoles` came with AUTHZ-01.
      publicApi: [
        'accessControl',
        'accessRoles',
        'authEnv',
        'createAuth',
        'platformAccessControl',
        'platformAccessRoles',
      ],
      // The libraries the code runs on, and the contract's roles and grants; the types (drizzle-orm,
      // @tc96/database/schemas) are erased.
      bundled: [
        '@better-auth/expo',
        '@tc96/auth-schemas/access',
        '@tc96/auth-schemas/errors',
        '@tc96/auth-schemas/validators',
        'better-auth/adapters/drizzle',
        'better-auth/api',
        'better-auth/minimal',
        'better-auth/plugins/access',
        'better-auth/plugins/admin',
        'better-auth/plugins/organization',
        'zod',
      ],
      refuses: {
        code: [
          `import type { PgDatabase } from 'drizzle-orm/pg-core'`,
          `import type { users } from '@tc96/database/schemas'`,
          `import { betterAuth } from 'better-auth/minimal'`,
          `import { organization, type OrganizationOptions } from 'better-auth/plugins/organization'`,
          `import { z } from 'zod'`,
          `export * from './create-auth'`,
          `import { eq } from 'drizzle-orm'`,
          `import { drizzle } from 'drizzle-orm/pglite'`,
          `import { users } from '@tc96/database/schemas'`,
          `import type { authClientEnv } from '@tc96/auth-schemas/env'`,
          `import type { App } from '@tc96/auth-api'`,
          `import '../test/schema'`,
          `export * from './../test/db'`,
          `const lazy = () => import('elysia')`,
        ],
        offenders: [
          'drizzle-orm',
          'drizzle-orm/pglite',
          '@tc96/database/schemas',
          'type @tc96/auth-schemas/env',
          'type @tc96/auth-api',
          './../test/db',
          '../test/schema',
          'elysia',
        ],
      },
    },
  },
})
