import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of ADR-0003: each entry of this package depends only on its own library.
 * `./validators` imports `zod` and `./env` imports `zod` (T49: the client env, isomorphic), and each imports its own files by a relative path
 * that never reaches another entry. No package of the family, nothing else.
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
    './validators': {
      values: ['zod'],
      publicApi: [
        'MAX_PASSWORD_LENGTH',
        'MIN_PASSWORD_LENGTH',
        'emailSchema',
        'nameSchema',
        'passwordSchema',
        'requestPasswordResetInput',
        'requiredPasswordSchema',
        'resetPasswordInput',
        'resetTokenSchema',
        'signInInput',
        'signUpInput',
        'validateEmail',
        'validateName',
        'validatePassword',
        'validateRequiredPassword',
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
