# @tc96/admin

TanStack Start app: private screens (tasks, users, and auth's organization, workspaces and platform), one feature folder per capability.

## Rules
- A private page route lives in `src/routes/_authed/`, as a folder (`<capability>/index.tsx`, `$id.tsx`), never a dotted name. `test/routes.test.ts` fails otherwise.
- Data flows UI, hook, server function, api: a `createServerFn` only in `functions/<capability>.functions.ts`; a call to `apps/api` only in `functions/<capability>.server.ts`, through the client of `features/core`.
- A Better Auth route under `/api/auth/*` is called through `createAuthApi` of `features/core`, the typed Better Auth client: no `fetch`, no hand-written payload type.
- `.server.ts` and `.client.ts` never enter a feature's `index.ts`; the browser build fails if a component imports a `.server.ts`.
- A file that imports a server entry (`@tc96/auth-actions/server`) is a `.server.ts`, even in `lib/` (`lib/return-to.server.ts`), so that build refuses it in the browser.
- The api address and env never reach the browser: read them only with `serverEnv()`, inside server handlers.
- Every call to the api goes through `upstreamFetch` (`src/server/upstream.ts`); `test/upstream.test.ts` covers it.
- A route file only wires: loader fills the query cache, the route page reads it, a state page draws. No state, decision or literal word in a route.
- Words come from `vocabulary.ts` and `src/config/`, never from a screen.
- A 403 is a page state with the reason, never a redirect.
- Reads are `useSuspenseQuery` and writes `useMutation` with the options of `lib/<capability>-queries.ts` and `-mutations.ts`; a mutation invalidates the capability's `all` key.
- `test/build.test.ts` runs the build script and checks the output `start` and the Dockerfile use.

## Commands
```sh
bun run dev:admin                       # from the root, :4000
bun test                                # in apps/admin
bun test ./test/pages.test.tsx          # one file
bun run build:admin
```

## Read before changing
- [README.md](README.md): what each folder holds.
- [docs/architecture/overview.md](../../docs/architecture/overview.md#73-a-feature-de-cliente-a-anatomia-de-auth): where a file goes in a feature; section 7.4 for the admin.
- [src/features/auth/AGENTS.md](src/features/auth/AGENTS.md): the session, sign-out and the return-to cookie.
- [docs/guidelines/testing.md](../../docs/guidelines/testing.md#4-apps): what each admin test layer proves.
- [test-cases/](../../test-cases/README.md): scenarios for tasks, users, organization, session and permissions.
