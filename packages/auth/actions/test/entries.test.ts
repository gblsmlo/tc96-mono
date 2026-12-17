import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of `actions`, per entry: the source imports its own files by
 * a relative path, types from `better-auth` (and its subpaths) and `@tc96/auth-schemas/validators`, and the error
 * codes of `@tc96/auth-schemas/errors` as values, which have no import of their own. The Better Auth client comes in as an argument, so no
 * library reaches either bundle. `.` runs in the browser (fetch, URL and window); `./server` in the server of an app
 * that proxies `/api/auth/*` (fetch, Request and Response). No React, no other package of the family, nothing else.
 */
const types = ['better-auth', 'better-auth/*', '@tc96/auth-schemas/validators']

checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: ['@tc96/auth-schemas/errors'],
      types,
      // The public API of the browser entry, as the README documents it (runtime values only): a new export lands
      // here on purpose. The proxy and the session read moved to `./server`; `loginUrl` and `safeRedirect` are in both.
      publicApi: [
        'AUTH_ERROR_MESSAGES',
        'EMAIL_TAKEN_CODE',
        'INVALID_TOKEN_CODE',
        'NETWORK_ERROR_MESSAGE',
        'acceptInvitation',
        'authErrorMessage',
        'authFeedback',
        'getInvitation',
        'loginUrl',
        'redirectTo',
        'rejectInvitation',
        'requestPasswordReset',
        'resetPassword',
        'safeRedirect',
        'signInWithEmail',
        'signOut',
        'signUpWithEmail',
      ],
      bundled: ['@tc96/auth-schemas/errors'],
      refuses: {
        code: [
          `import type { SignInInput } from '@tc96/auth-schemas/validators'`,
          `import type { BetterAuthClientOptions } from 'better-auth'`,
          `import type { createAuthClient } from 'better-auth/client'`,
          `export * from './sign-in-with-email'`,
          `import { authErrorMessage } from './auth-messages'`,
          `import { signInInput } from '@tc96/auth-schemas/validators'`,
          `import type { users } from '@tc96/database/schemas'`,
          `import { createAuthClient } from 'better-auth/react'`,
          `import type { Auth } from '@tc96/auth-config'`,
          `import { useState } from 'react'`,
          `import type { useSignInForm } from '@tc96/auth-hooks'`,
          `import '../test/fake-auth-client'`,
          `export * from './../test/fake-auth-client'`,
          `const lazy = () => import('zod')`,
        ],
        offenders: [
          '@tc96/auth-schemas/validators',
          'type @tc96/database/schemas',
          'better-auth/react',
          'type @tc96/auth-config',
          'react',
          'type @tc96/auth-hooks',
          './../test/fake-auth-client',
          '../test/fake-auth-client',
          'zod',
        ],
      },
    },
    './server': {
      types,
      // The server handlers, as the README documents them: the proxy of `/api/auth/*`, the session read, the login
      // URL a server redirects to, and the rule of the `returnTo` it carries.
      publicApi: ['fetchSessionUser', 'loginUrl', 'proxyAuthRequest', 'safeRedirect'],
      bundled: [],
      refuses: {
        code: [
          `import type { AuthFetch } from './auth-client'`,
          `export * from './proxy-auth-request'`,
          `import { useState } from 'react'`,
          `import { createAuthClient } from 'better-auth/client'`,
          `import type { Auth } from '@tc96/auth-config'`,
          `import '../test/fake-auth-client'`,
        ],
        offenders: ['react', 'better-auth/client', 'type @tc96/auth-config', '../test/fake-auth-client'],
      },
    },
  },
})
