# Testing

The test rules an agent follows in this repository: where each test lives, how it is named, how to run only what changed, how a browser spec is built and how a proof is checked. What each layer proves and why is defined in [`docs/TESTING.md`](docs/TESTING.md) (pt-BR); what must be true, scenario by scenario, lives in [`test-cases/`](test-cases/README.md). [`AGENTS.md`](AGENTS.md) points here.

## Where each test lives

| Layer | Where | What it proves | Without |
| --- | --- | --- | --- |
| Domain | `packages/core/<capability>/test/` | the rules and use-cases, on an in-memory gateway that records its calls | database, network |
| Store | `packages/infra/database/test/stores/` | the store under the domain's real use-cases | a real Postgres (PGlite instead) |
| Api | `apps/api/test/*.test.ts` | each route's status by role and organization, the app in process over PGlite with a real Better Auth session, called through Eden | network |
| Admin, request scope | `apps/admin/test/auth-request.test.ts` | what a `.server.ts` that reads the request or sets a response header answers, and the headers it set: `respondIn(request, run)` of `test/start-request.ts` | a running api |
| Admin, api calls | `apps/admin/test/<capability>.test.ts` | each call to `apps/api` (`features/<capability>/functions/<capability>.server.ts`): the value, 403 → `Forbidden`, 404, any other status throws; inside `inRequest(visitorRequest(cookie))` with a spy on `fetch` | a running api |
| Admin, query options | `apps/admin/test/<capability>-lib.test.ts` | the key of each read carries what changes the answer; each write's `onSuccess` invalidates the capability's reads when saved and nothing on a refusal, with a spied `QueryClient` | network |
| Admin, pages | `apps/admin/test/pages.test.tsx` | each state of a page renders its title and its way out: `renderToStaticMarkup` inside a bare router and a `QueryClientProvider`, the data passed as props | a DOM (the admin has no DOM preload) |
| Web | `apps/web/test/*.test.tsx` | each page per state, with Testing Library under `<StrictMode>` and a spy on `fetch` | a browser |
| Browser | `apps/playwright/src/<capability>/*.e2e.ts` | what only a browser runs: an event handler of the admin (a submit, a box, a button), a route page that reads the router and the query cache, a session across apps | doubles |

Pick the lowest layer that can prove the rule. A click in the admin has no proof below the browser: write it as a browser spec or as a gap in `test-cases/`, never as a render test that passes.

- What must be true, scenario by scenario (area → feature → scenario, each with its proof), lives in `test-cases/<area>/<feature>.md`; its README lists the scoped command of each layer: `bun test ./test/<file>.test.ts` (always with `./`: a bare word matches by substring) and, in `apps/playwright`, `bun --bun playwright test src/<capability>/` (the folder ends in `/`) or `--grep @<tag>`, listed first with `--list`. The domain's tests run with no database, on an in-memory gateway that records its calls; the stores are tested on PGlite under the domain's real use-cases.
- `bun test` reads the `bunfig.toml` of the directory it runs from, so the DOM reaches only the workspaces that render: `hooks`, `forms` and the web (its auth pages, `apps/web/test/auth-pages.test.tsx`) preload `@tc96/test-kit/happy-dom` and `@tc96/test-kit/testing-library` from their own `bunfig.toml`; an app declares no platform, so `@tc96/boundaries` allows it. The packages without a browser entry test without a DOM.
- The rules of hooks have no linter while Bun has no `bun lint` (ADR-0009): the `@tc96/test-kit/testing-library` preload calls `configure({ reactStrictMode: true })`, so every `render` and `renderHook` of `hooks`, `forms` and the web runs under `<StrictMode>` (each component renders twice, each effect runs setup, cleanup, setup), so an impure render or an effect without a matching cleanup runs twice, and fails a test that asserts on its external effect (the exact call count, the listeners left, what was written); a test that does not assert on it still passes. `test/strict-mode.test.tsx` in both packages proves the wrapper is on. An effect that touches an external system cancels or undoes it in its cleanup (as `useRedirectSignedIn` does), and its test asserts on that system. Opt a call out with `reactStrictMode: false` only with a comment that says why. A Hook after an early return, a missing effect dependency, and every hook of the admin and of the web outside its auth pages (which have no render tests) are still caught only in review. A web test waits one task (`setTimeout(…, 0)`) before it counts the redirects of `useRedirectSignedIn`.

## Browser specs

- The browser suite is `bun run test:e2e` (`@tc96/playwright` in `apps/playwright`: Playwright under Bun, `bun --bun playwright test`, on the database `tc96_e2e` and the ports 3200, 3201 and 3202; its README has the steps). It is not part of `bun run check`; CI runs it only on demand (`.github/workflows/e2e.yml`: `workflow_dispatch` or the `e2e` label). A spec is `src/<capability>/*.e2e.ts` (ADR-0013), never `*.spec.ts` (which `bun test` collects), tagged (`@smoke`, `@auth`, `@tasks`, `@users`), with a unique email per test and its data removed through the fixtures (`cleanupUser`), never raw SQL. While writing the specs of one folder, run `bun run test:e2e:scope <folder under src>` from the root (`--deps` adds the dependents `apps/playwright/scopes.json` declares, `--list` lists without a server): it prints time, files, tests, passed, failed and skipped per step, and never replaces `bun run test:e2e`.
- One folder per capability, with the apps' names (`src/auth/`, `src/tasks/`), and `src/smoke/` for the short list; the `setup` and `teardown` projects sit at the root of `src/` (ADR-0013). `playwright.config.ts` has `testDir: 'src'`.
- A capability's own fixtures live beside its specs in `src/<capability>/<capability>-fixtures.ts`, extending `test` from `src/fixtures.ts`: an account per test (`owner`, signed in with a new organization; `outsider`, with none), its data created through the api (`createTask`), all removed after the test. A spec with its own account starts signed out: `test.use({ storageState: { cookies: [], origins: [] } })`.
- Wait for hydration before the first click: `reactHydrated(locator)` in the admin, `hydrated(page)` in the web. After a click that changes apps, `await landedOn(page)`; never `waitForURL` nor `toHaveURL` (`apps/playwright/README.md`).
- Tag each test with its capability (`@auth`, `@tasks`, `@users`), `@regression` for the journey of a fixed defect, `@smoke` for the short list.

## Running only what changed

- `bun run test` runs `bun test` in every workspace outside `packages/tooling/*` (`apps/playwright` included: its `test/` proves the suite's own wiring, never a browser); `bun run test:tooling` in `packages/tooling/*`, including the boundaries rules over the real repository. From a package root, `bun test`. One package: `bun run --filter '@tc96/<name>' test`. Only what a change touches: `bun run test:affected` (the changed workspaces, their dependents and, without theirs, the workspaces whose tests read the whole repository, against `main` or `--base <ref>`; a root document alone tests nothing; never `bun test --changed` across workspaces, whose import graph misses an import by package name); it does not replace `bun run check`. One test: `bun test -t "<name>"` or `bun test <path>`.
- `bun test` matches a bare word by substring: pass `./test/<file>.test.ts`, one or more. A filter that matches nothing exits with `had no matches`; `bun test` with no filter runs the whole workspace.
- Playwright reads its filter as a regex over the path: end a folder with `/` and list before running, `bun --bun --env-file=.env.example playwright test --list src/<capability>/`. Running needs the Postgres (`docker compose up -d --wait db`), the suite's `apps/playwright/.env` and the three apps, which Playwright starts.
- One test process at a time, at most two workers; the browser suite runs one worker, since its specs share one database and one saved session.
- `bun test` checks no types: `bun run typecheck` (`tsc --noEmit` in every workspace; the web runs `astro sync` first, so `.astro` files are not type-checked) is a separate step.
- After moving files, changing imports or a `package.json`, run `bun run test:tooling`, and `bun run lint:generate` when a manifest or a dependency changed.

## Checking a proof

- A test proves a rule only if it fails when the rule is false. Before calling a proof done, break the rule in the code (drop the invalidation, return the wrong status), run the test, see it fail, and restore the code.
- A test that proves a scenario of `test-cases/` is named in the scenario's Proof cell, as `<path>::<test name>`. A scenario with no proof is listed under `## Lacunas` with who decides; a scenario ID is never renumbered nor reused.
- Report each run with its time, files, tests, passed, failed and skipped. A scoped run never replaces the gate: the pull request says what ran, with the counts, and that the full `bun run check` is CI's.
- Fix any format, type or test error until `bun run check` is green, and add or update tests for the code you change, even if nobody asked.
