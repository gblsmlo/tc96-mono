import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of `hooks`: the source imports its own files by a relative path, and from
 * elsewhere only React, TanStack Form, the React client of Better Auth and the member of the family below it
 * (`@tc96/auth-actions`). Never `forms`, `config` or `api`, and never `schemas` (T48 of CORE-04: `hooks` never
 * imported it, so its package.json no longer declares it), nothing else.
 */
checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: [
        'react',
        '@tanstack/react-form',
        'better-auth/react',
        'better-auth/client/plugins',
        '@tc96/auth-actions',
      ],
      // The runtime values, as the README documents them: a new export lands here on purpose.
      publicApi: [
        'createAuthClient',
        'useInvitation',
        'useRedirectSignedIn',
        'useRequestPasswordResetForm',
        'useResetPasswordForm',
        'useSession',
        'useSignInForm',
        'useSignUpForm',
      ],
      // The libraries it calls at runtime and the action package below it (the validator types reach `hooks` only
      // through the types of actions).
      bundled: [
        '@tanstack/react-form',
        '@tc96/auth-actions',
        'better-auth/client/plugins',
        'better-auth/react',
        'react',
      ],
      refuses: {
        code: [
          `import { useEffect } from 'react'`,
          `import { revalidateLogic, useForm } from '@tanstack/react-form'`,
          `import { createAuthClient } from 'better-auth/react'`,
          `import { type AuthClient, signInWithEmail } from '@tc96/auth-actions'`,
          `import type { SignInInput } from '@tc96/auth-schemas/validators'`,
          `export * from './use-session'`,
          `import { createAuthClient as vanilla } from 'better-auth/client'`,
          `import type { users } from '@tc96/database/schemas'`,
          `import { SignInForm } from '@tc96/auth-forms'`,
          `import type { Auth } from '@tc96/auth-config'`,
          `import { createRoot } from 'react-dom/client'`,
          `import { Button } from '@tc96/ui/button'`,
          `import '../test/fake-auth-client'`,
          `export * from './../test/fake-auth-client'`,
          `const lazy = () => import('zod')`,
        ],
        offenders: [
          'type @tc96/auth-schemas/validators',
          'better-auth/client',
          'type @tc96/database/schemas',
          '@tc96/auth-forms',
          'type @tc96/auth-config',
          'react-dom/client',
          '@tc96/ui/button',
          './../test/fake-auth-client',
          '../test/fake-auth-client',
          'zod',
        ],
      },
    },
  },
})
