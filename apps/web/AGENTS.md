# @tc96/web

Astro site with React islands: public auth pages and the tasks screens. Static build.

## Rules
- Only `src/env.ts` reads `import.meta.env`. `test/env-boundary.test.ts` fails for any other file.
- No class in `src/**` may be one `test/web-hygiene.test.ts` forbids.
- A page in `src/pages/` mounts a document layout and the feature page (an island), with no logic.
- Auth pages render the `@tc96/ui` auth blocks and call `@tc96/auth-actions`; validation comes from `@tc96/auth-schemas/validators`. No auth page reads or writes `?redirect=`.
- A form that is not auth follows `src/features/form-example`: a Zod schema in a file named by its domain, the values type from `z.infer`, TanStack Form validating by that schema on the form and on each field, and `@tc96/ui` components imported by the app. The web declares `zod` for it.
- The tasks client calls the api from the browser with `credentials: 'include'`; there is no `server/`, `api/` or `functions/` folder.
- A screen is one page per state, each wrapping a layout; `WorkspaceLayout` creates its store per mount, never a module store.
- Words live in `src/config/vocabulary.ts`, fixed values in `src/config/constants.ts`.
- A missing or invalid `PUBLIC_*` variable fails `astro build` by name; `test/env.test.ts` covers it.

## Commands
```sh
bun run dev:web                         # from the root, :3000
bun test                                # in apps/web
bun test ./test/tasks-pages.test.tsx    # one file
bun run build:web
bun run typecheck                       # runs astro sync first
```

## Read before changing
- [README.md](README.md): env variables and the auth and tasks screens.
- [docs/architecture/overview.md](../../docs/architecture/overview.md#73-a-feature-de-cliente-a-anatomia-de-auth): where a file goes in a feature; section 7.5 for the web.
- [src/features/auth/AGENTS.md](src/features/auth/AGENTS.md): the auth pages.
- [docs/guidelines/testing.md](../../docs/guidelines/testing.md#4-apps): what each web test layer proves.
- [test-cases/](../../test-cases/README.md): scenarios for sign-in, sign-up and password reset.
