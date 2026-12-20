# @tc96/auth-schemas

The contract of the auth family (kind `contract`): the validation rules of sign-in, sign-up and the password reset, the env shape a client app exposes, and the roles and permissions (AUTHZ-01), on `zod` only, with no dependency on any other `@tc96/auth-*` package. Both sides of the api import it: `forms` and `actions` on the client. A source workspace of this repository (no build). The auth tables are not here: they are plain drizzle tables of `@tc96/database` (`src/schemas/auth.ts`, phase 2 of TPL-01).

Five entries, chosen explicitly (there is no `.` entry), all isomorphic:

- `@tc96/auth-schemas/validators`: the zod schemas and field validators of sign-in and sign-up, and the bodies of the password reset.
- `@tc96/auth-schemas/access`: the roles (`ROLES`, `roleSchema`, `CREATOR_ROLE`), the resources and their actions (`STATEMENTS`), and what each role may do (`ROLE_GRANTS`, `roleCan`); the same for the platform, above every organization (`PLATFORM_ROLES`, `platformRoleSchema`, `DEFAULT_PLATFORM_ROLE`, `PLATFORM_STATEMENTS`, `PLATFORM_ROLE_GRANTS`, `platformRoleCan`). `@tc96/auth-config` builds Better Auth's two access controls from it: the organization plugin's and the `admin` plugin's.
- `@tc96/auth-schemas/errors`: the error codes the api of the family answers beyond Better Auth's own: `TOO_MANY_ATTEMPTS_CODE` (`TOO_MANY_ATTEMPTS`, the sixth sign-in of an email after 5 failures in 15 minutes, 429) and `FORBIDDEN_ORIGIN_CODE` (`FORBIDDEN_ORIGIN`, a mutation from a refused origin). No import: `@tc96/auth-config` throws them, `@tc96/auth-actions` turns them into pt-BR messages.
- `@tc96/auth-schemas/organization`: the rules of Better Auth's organizations that a client applies before calling the api: `organizationSlug` (the slug of a new organization, without accents, cut to 40 characters, then a random suffix) and `pendingInvitations` (the pending invitations that have not expired, soonest first). No import.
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

`normalizeEmail(email)` trims the email and lowers its case: the one spelling the api keeps and looks up, so `" Ana@X.com "` and `ana@x.com` are one account (`@tc96/auth-config` applies it to sign-up, sign-in and a reset request).

`signInInput` (`email`, `password`) and `signUpInput` (`name`, `email`, `password`) validate a whole body (a route, a test), with the types `SignInInput` and `SignUpInput`. `validateEmail`, `validateName`, `validateRequiredPassword` and `validatePassword` validate one field, for a form that validates field by field (TanStack Form): each returns the first message of its schema, or `undefined`.

The password reset (`src/validators/password-reset.ts`, AUTH-04): `resetTokenSchema` (the token of a reset link, not empty: `Este link é inválido ou expirou. Peça um novo.`) and its field validator `validateResetToken`, which `ResetPasswordForm` of `@tc96/auth-forms` runs on its `token` prop before calling the api. The reset email is `emailSchema` and the new password `passwordSchema`, through `validateEmail` and `validatePassword`. The types `RequestPasswordResetInput` (`email`) and `ResetPasswordInput` (`token`, `password`), which `requestPasswordReset` and `resetPassword` of `@tc96/auth-actions` take, come from `SignUpInput` and `resetTokenSchema`.

```ts
import { signUpInput, validatePassword } from '@tc96/auth-schemas/validators'

validatePassword('short') // 'A senha precisa ter ao menos 8 caracteres.'
signUpInput.parse({ name: ' Ana ', email: 'ana@example.com', password: 'correct horse' }) // name: 'Ana'
```

## `./access`

The one source of the role vocabulary (AUTHZ-01). `test/access-single-source.test.ts` scans `apps/*/src/**` and `packages/**/src/**`, strips the comments with a small scanner that keeps string literals intact, so a `/*` in a glob or a `//` in a URL stays code (prose and Markdown code spans name the roles), and fails on `owner`, `admin` or `member` written in code outside `src/access/`: a string in single quotes, double quotes or backticks, or an unquoted object key (`{ owner: … }`). Import the words from here. It is a guard, not a proof: a role built at runtime (`'own' + 'er'`) passes. The test pins the lines it catches and the ones it ignores (`'administrator'`, `ROLE_GRANTS.owner`, a parameter `(member: Member)`). Its allowlist names each exception and why (the default of `members.role` in `@tc96/database`, an infra package that may not import a contract; the e2e server named `admin`; a `member` key meaning a workspace in `.oxlintrc.json`), and fails on an entry that no longer exists; the migrations sit outside `src/`.

| Export | |
| --- | --- |
| `ROLES` | `['owner', 'admin', 'member']`, Better Auth's roles. `Role` is its type. |
| `roleSchema` | `z.enum(ROLES)`. |
| `CREATOR_ROLE` | `'owner'`: whoever creates an organization (`creatorRole` of `createAuth`), and the role the api keeps at least one of in every organization. |
| `DEFAULT_ROLE` | `'member'`: the role of a user the api adds to an organization (`POST /users`), Better Auth's own default for a new member. Raising it is someone else's explicit act. |
| `STATEMENTS` | Every resource and its actions: Better Auth's default statements (`organization`, `member`, `invitation`, `team`, `ac`), copied as data, plus `user: ['list', 'read', 'create', 'update', 'delete']`. `Resource`, `Action<R>` and `Permission` (`{ resource, action }`, what a route asks for) are its types. |
| `ROLE_GRANTS` | What each role may do: Better Auth's default `owner`, `admin` and `member`, plus every `user` action for `owner` and `admin`. |
| `roleCan(role, resource, action)` | Whether `ROLE_GRANTS` grants it, for a client that hides what the role may not do. The api decides on its own, through Better Auth. |

| Resource | `owner` | `admin` | `member` |
| --- | --- | --- | --- |
| `user` | `list`, `read`, `create`, `update`, `delete` | `list`, `read`, `create`, `update`, `delete` | none |
| `organization` | `update`, `delete` | `update` | none |
| `member` | `create`, `update`, `delete` | `create`, `update`, `delete` | none |
| `invitation` | `create`, `cancel` | `create`, `cancel` | none |
| `team` | `create`, `update`, `delete` | `create`, `update`, `delete` | none |
| `ac` | `create`, `read`, `update`, `delete` | `create`, `read`, `update`, `delete` | `read` |

`users` is identity across tenants, so the `user` actions act on the members of the session's active organization only: `list` and `read` see its members, `create` makes a user and adds it as a member (`DEFAULT_ROLE`), `update` changes a member's name (shared by every organization of that user; never the email, which only the person changes, through Better Auth's verified `changeEmail`: AUTHZ-01 gap L3b), and `delete` removes the member from the organization (its `members` row), never the user. The `STATEMENTS` copy of Better Auth's defaults follows each Better Auth upgrade by hand; `@tc96/auth-config`'s tests fail when they drift.

## Development

```bash
bun test              # the validators, the env shape, entry purity and the bundle, without a DOM
bun run typecheck
```

- `test/validators.test.ts`: each validator's messages and limits, the parsed (trimmed) values and `normalizeEmail`; `test/password-reset.test.ts`: the reset token.
- `test/env.test.ts`: `authClientEnv` accepts the two http(s) URLs and refuses anything else (another scheme included, such as `foo:bar`, whose origin is `"null"`), naming the key.
- `test/access.test.ts`: the roles and `roleSchema`, `CREATOR_ROLE`, every grant inside `STATEMENTS`, and `roleCan` on the matrix; the platform roles, every platform grant inside `PLATFORM_STATEMENTS`, no role that impersonates or sets a role, and `platformRoleCan`.
- `test/access-single-source.test.ts`: no role in code (a literal in any quote, or a key) in `src/**` outside `src/access/`, comments stripped, but the allowlist, each entry with its reason and still present; the patterns and the comment stripping pin their own examples.
- `test/entries.test.ts` pins the imports of each entry (`zod` only; none for `./errors` and `./organization`), in the source and in the bundle, and the public export lists.
- `test/organization.test.ts`: the slug of a name with accents, a long name and a name with no letter; the pending invitations, soonest first.
- `test/no-dom.test.ts` proves the tests run without a DOM.
