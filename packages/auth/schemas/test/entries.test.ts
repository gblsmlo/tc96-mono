import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of the auth family: each entry of this package depends only on its own library.
 * `./validators` imports `zod`, `./env` imports `zod` (T49: the client env, isomorphic) and `./access` imports `zod`
 * (AUTHZ-01: the roles and the permission matrix), and each imports its own files by a relative path that never
 * reaches another entry. No package of the family, nothing else.
 */

// One fixture for every entry: each refuses what another one allows.
const fixture = [
  `import { pgTable } from 'drizzle-orm/pg-core'`,
  `import { drizzle } from 'drizzle-orm/pglite'`,
  `import type { Auth } from '@tc96/auth-config'`,
  `export { z } from 'zod'`,
  `import '../validators'`,
  `import './../validators'`,
  `const lazy = () => import('better-auth')`,
  `export * from './auth-columns'`,
]

checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    './access': {
      values: ['zod'],
      // The roles, the statements and the grants, of the organization and of the platform: a new export lands here on
      // purpose. The types (`Role`,
      // `Resource`, `Action`, `Permission`, `Statements`, `RoleGrants`) are pinned by tsc.
      publicApi: [
        'CREATOR_ROLE',
        'DEFAULT_PLATFORM_ROLE',
        'DEFAULT_ROLE',
        'PLATFORM_ROLES',
        'PLATFORM_ROLE_GRANTS',
        'PLATFORM_STATEMENTS',
        'ROLES',
        'ROLE_GRANTS',
        'STATEMENTS',
        'platformRoleCan',
        'platformRoleSchema',
        'roleCan',
        'roleSchema',
      ],
      bundled: ['zod'],
      refuses: {
        code: fixture,
        offenders: [
          'drizzle-orm/pg-core',
          'drizzle-orm/pglite',
          'type @tc96/auth-config',
          '../validators',
          './../validators',
          'better-auth',
        ],
      },
    },
    './env': {
      values: ['zod'],
      // The client env shape, moved here from `@tc96/auth-config` (T49): a new export lands here on purpose.
      publicApi: ['authClientEnv'],
      bundled: ['zod'],
      refuses: {
        code: fixture,
        offenders: [
          'drizzle-orm/pg-core',
          'drizzle-orm/pglite',
          'type @tc96/auth-config',
          '../validators',
          './../validators',
          'better-auth',
        ],
      },
    },
    './errors': {
      values: [],
      // The codes the family's api answers beyond Better Auth's own: a new export lands here on purpose.
      publicApi: ['FORBIDDEN_ORIGIN_CODE', 'TOO_MANY_ATTEMPTS_CODE'],
      bundled: [],
      refuses: {
        code: fixture,
        offenders: [
          'drizzle-orm/pg-core',
          'drizzle-orm/pglite',
          'type @tc96/auth-config',
          'zod',
          '../validators',
          './../validators',
          'better-auth',
        ],
      },
    },
    './organization': {
      values: [],
      // The organization rules a client applies before it calls the api: a new export lands here on purpose.
      publicApi: ['organizationSlug', 'pendingInvitations'],
      bundled: [],
      refuses: {
        code: fixture,
        offenders: [
          'drizzle-orm/pg-core',
          'drizzle-orm/pglite',
          'type @tc96/auth-config',
          'zod',
          '../validators',
          './../validators',
          'better-auth',
        ],
      },
    },
    './validators': {
      values: ['zod'],
      publicApi: [
        'MAX_PASSWORD_LENGTH',
        'MIN_PASSWORD_LENGTH',
        'emailSchema',
        'nameSchema',
        'normalizeEmail',
        'passwordSchema',
        'requiredPasswordSchema',
        'resetTokenSchema',
        'signInInput',
        'signUpInput',
        'validateEmail',
        'validateName',
        'validatePassword',
        'validateRequiredPassword',
        'validateResetToken',
      ],
      bundled: ['zod'],
      refuses: {
        code: fixture,
        offenders: [
          'drizzle-orm/pg-core',
          'drizzle-orm/pglite',
          'type @tc96/auth-config',
          '../validators',
          './../validators',
          'better-auth',
        ],
      },
    },
  },
})
