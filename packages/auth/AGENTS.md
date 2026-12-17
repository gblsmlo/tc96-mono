# packages/auth
The auth family: `schemas` (contract), `config` and `api` (sdk, run in the api process), `actions` and `hooks` (client, talk to the api by HTTP).

## Rules
- `sdk` and `client` never import each other (B5), and nothing here imports another family (B6). Families compose in the app, by injection (`createAuth(db, { schema })`).
- `config` and `api` take `infra` only by `import type`, in `devDependencies`; tables arrive by injection (B2).
- Every `exports` entry declares its platform in the `tc96` manifest and uses nothing that platform forbids (B1, B9).
- The public export list of each entry is pinned in the package's `test/entries.test.ts` (`checkEntries` of `@tc96/package-checks`): change the source, that list and the package README together.
- Every `dependencies` entry must be imported by some `src/**` file (B14). These workspaces have no peers.
- `@tc96/auth-schemas`: `./validators`, `./env` and `./access` import only `zod`; a new validator goes in `./validators`, in a file named by its domain.
- A call to the Better Auth client goes through an action in `actions`, which receives the client as an argument; the hook creates the client and passes it on.
- A client workspace never declares `@tc96/auth-config`.

## Instance and tables
- `createAuth(db, { schema, secret, baseURL, trustedOrigins })` of `@tc96/auth-config` mounts Better Auth on the drizzle adapter. `apps/api/src/index.ts` calls it with `schema` (`import * as schema from '@tc96/database/schemas'`) and the `authEnv` keys (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`), which `apps/api/src/env.ts` spreads into `createEnv`.
- The user is the `users` row (`usePlural`, `generateId: 'serial'`). `sessions`, `accounts`, `verifications`, `organizations`, `members` and `invitations` are plain drizzle tables in `packages/infra/database/src/schemas/auth.ts`. The organization plugin is on, without teams.
- To customize a table, edit it there and run `db:generate`. Never `npx auth generate` or `auth migrate`.
- Better Auth returns ids as strings: convert with `Number()`.

## Session, roles and permission
- `authPlugin(auth)` of `@tc96/auth-api` adds the `auth` and `permission` route macros; what each answers is in the api's file, linked below.
- `owner`, `admin` and `member`, and what each may do, live only in `@tc96/auth-schemas/access`. `createAuth` turns them into Better Auth's access control, with `creatorRole: 'owner'` and `allowUserToCreateOrganization: true`.
- `schemas/test/access-single-source.test.ts` fails when a role is written in code (a quoted literal or an object key, comments stripped) in any other `src/**`, outside the allowlist with a reason.
- A new session activates the user's oldest organization in which the role administers something; if none does, the oldest (`createdAt`, then `id`).
- `session.activeOrganizationId` is a number and a member's `organizationId` a string; Better Auth's `update-member-role`, `remove-member` and team routes compare them with `===`, so a caller passes `organizationId` as a string.
- `@tc96/auth-schemas/env` holds `authClientEnv` (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`, http or https URLs only): the env a client app exposes to the browser.

## Commands
```sh
bun run --filter '@tc96/auth-config' test
cd packages/auth/schemas && bun test ./test/access.test.ts
bun run lint
```
After a permission matrix change run `@tc96/auth-schemas`, `@tc96/auth-config` and `@tc96/api`.

## Read before changing
- [apps/api/AGENTS.md](../../apps/api/AGENTS.md): the routes, the public list and the users rules.
- [web auth pages](../../apps/web/src/features/auth/AGENTS.md) and [admin session](../../apps/admin/src/features/auth/AGENTS.md): the two client sides.
- [docs/architecture/overview.md](../../docs/architecture/overview.md) section 4.1: where new auth code goes.
- [.oxlintrc.json](../../.oxlintrc.json): the import rules of this folder.
