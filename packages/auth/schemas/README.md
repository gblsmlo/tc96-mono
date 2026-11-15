# @tc96/auth-schemas

The contract of the auth family (kind `contract`, ADR-0003): the validation rules of sign-in, sign-up and the password reset and the env shape a client app exposes, on `zod` only, with no dependency on any other `@tc96/auth-*` package. Both sides of the api import it: `forms` and `actions` on the client. A source workspace of this repository (no build). The auth tables are not here: they are plain drizzle tables of `@tc96/database` (`src/schemas/auth.ts`, phase 2 of TPL-01).

Two entries, chosen explicitly (there is no `.` entry), both isomorphic:

- `@tc96/auth-schemas/validators`: the zod schemas and field validators of sign-in and sign-up, and the bodies of the password reset.
- `@tc96/auth-schemas/env`: `authClientEnv`, the zod shape of the env a client app exposes to the browser (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`, each an `http:` or `https:` URL), moved here from `@tc96/auth-config` (T49 of CORE-04). The web validates it once in `apps/web/src/env.ts` (`createEnv(authClientEnv, …)`).

Dependency: `zod 4.6.7`, at the version the whole repository pins.

## `./validators`

Zod 4 schemas with the pt-BR messages of the tc96-mono web app, and Better Auth's default password limits (`MIN_PASSWORD_LENGTH = 8`, `MAX_PASSWORD_LENGTH = 128`):

| Schema | Rule | Message |
| --- | --- | --- |
| `emailSchema` | trimmed, then `local@domain.tld` | `Informe um e-mail válido.` |
| `nameSchema` | trimmed, then not empty | `Informe seu nome.` |
| `requiredPasswordSchema` | not empty, any length (sign-in) | `Informe sua senha.` |
| `passwordSchema` | 8 to 128 characters (sign-up) | `A senha precisa ter ao menos 8 caracteres.` / `A senha pode ter no máximo 128 caracteres.` |

`signInInput` (`email`, `password`) and `signUpInput` (`name`, `email`, `password`) validate a whole body (a route, a test), with the types `SignInInput` and `SignUpInput`.

The password reset (`src/validators/password-reset.ts`, AUTH-04): `requestPasswordResetInput` (`email`, with `emailSchema`) and `resetPasswordInput` (`token`, with `resetTokenSchema`: not empty, `Este link é inválido ou expirou. Peça um novo.`; `password`, with `passwordSchema`), with the types `RequestPasswordResetInput` and `ResetPasswordInput` that `requestPasswordReset` and `resetPassword` of `@tc96/auth-actions` take. `validateEmail`, `validateName`, `validateRequiredPassword` and `validatePassword` validate one field, for a form that validates field by field (TanStack Form): each returns the first message of its schema, or `undefined`.

```ts
import { signUpInput, validatePassword } from '@tc96/auth-schemas/validators'

validatePassword('short') // 'A senha precisa ter ao menos 8 caracteres.'
signUpInput.parse({ name: ' Ana ', email: 'ana@example.com', password: 'correct horse' }) // name: 'Ana'
```

## Development

```bash
bun test              # the validators, the env shape, entry purity and the bundle, without a DOM
bun run typecheck
```

- `test/validators.test.ts`: each validator's messages and limits, and the parsed (trimmed) values; `test/password-reset.test.ts`: the two reset bodies.
- `test/env.test.ts`: `authClientEnv` accepts the two http(s) URLs and refuses anything else (another scheme included, such as `foo:bar`, whose origin is `"null"`), naming the key.
- `test/entries.test.ts` pins the imports of each entry (`zod` only), in the source and in the bundle, and the public export lists.
- `test/no-dom.test.ts` proves the tests run without a DOM.
