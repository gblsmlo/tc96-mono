import { checkEntries } from '@tc96/package-checks'
import { join } from 'node:path'

/**
 * The static invariant of ADR-0003 for `forms`: the source imports its own files by a relative path, and from
 * elsewhere only React, TanStack Form and the three members of the family below it (`@tc96/auth-hooks`,
 * `@tc96/auth-actions` and `@tc96/auth-schemas/validators`). No UI kit, ever (`@tc96/ui`, `@base-ui/react`,
 * `lucide-react`): the consumer injects its components through `AuthFormsProvider`. No Better Auth either: the client
 * comes in as a prop. The bundle is built with the production JSX runtime, as the script's NODE_ENV=production does.
 */
checkEntries({
  root: join(import.meta.dir, '..'),
  entries: {
    '.': {
      values: [
        'react',
        '@tanstack/react-form',
        '@tc96/auth-hooks',
        '@tc96/auth-actions',
        '@tc96/auth-schemas/validators',
      ],
      // The runtime values, as the README documents them: a new export lands here on purpose.
      publicApi: ['AuthFormsProvider', 'SignInForm', 'SignUpForm', 'defaultAuthFormLabels', 'useAuthFormsUi'],
      // React and its production JSX runtime, and the three members below it. TanStack Form reaches `forms` through
      // the form API of `hooks`, so the bundle does not import it.
      bundled: [
        '@tc96/auth-actions',
        '@tc96/auth-hooks',
        '@tc96/auth-schemas/validators',
        'react',
        'react/jsx-runtime',
      ],
      refuses: {
        code: [
          `import { createContext, useContext } from 'react'`,
          `import { useStore } from '@tanstack/react-form'`,
          `import { type AuthFailure, useSignInForm } from '@tc96/auth-hooks'`,
          `import { type AuthClient, authFeedback } from '@tc96/auth-actions'`,
          `import { validateEmail } from '@tc96/auth-schemas/validators'`,
          `export * from './sign-in-form'`,
          `import { Button } from '@tc96/ui/button'`,
          `import { Field } from '@base-ui/react/field'`,
          `import { EyeIcon } from 'lucide-react'`,
          `import { createAuthClient } from 'better-auth/react'`,
          `import type { AuthSchema } from '@tc96/auth-schemas/tables'`,
          `import type { App } from '@tc96/auth-api'`,
          `import '../test/fake-auth-forms-ui'`,
          `export * from './../test/fake-auth-forms-ui'`,
          `const lazy = () => import('zod')`,
        ],
        offenders: [
          '@tc96/ui/button',
          '@base-ui/react/field',
          'lucide-react',
          'better-auth/react',
          'type @tc96/auth-schemas/tables',
          'type @tc96/auth-api',
          './../test/fake-auth-forms-ui',
          '../test/fake-auth-forms-ui',
          'zod',
        ],
      },
    },
  },
})
