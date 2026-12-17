# @tc96/playwright

Browser suite: Playwright under Bun against the real api, web and admin, on its own database `tc96_e2e`. Outside `bun run check`; CI runs it on demand.

## Rules
- A spec is `src/<capability>/*.e2e.ts`, never `*.spec.ts`; `test/collect.test.ts` fails if `bun test` would collect an e2e file.
- Tag every test with its capability (`@auth`, `@tasks`, `@users`, `@organization`, `@platform`), `@smoke` for the short list, `@regression` for a fixed defect.
- One account per test (`uniqueEmail()`, `owner`, `outsider`), removed by the fixtures (`cleanupUser`). No raw SQL in a spec.
- Wait for hydration before the first click: `reactHydrated(locator)` in the admin, `hydrated(page)` in the web.
- After a click that changes app, `await landedOn(page)`; never `waitForURL` or `toHaveURL`.
- A spec that needs a visitor starts with `test.use({ storageState: { cookies: [], origins: [] } })`.
- The runner refuses the dev database (`readE2eEnv`, `assertE2eDatabase`); `test/env.test.ts` and `test/database-guard.test.ts` fail if that guard weakens.
- One worker, and no other e2e run on the machine: they share the ports 3200 to 3202 and the database.
- No `test.only`; a `test.skip` carries the reason and the issue that reopens it.

## Commands
```sh
bun run test:e2e:install
bun run test:e2e -- --list src/tasks/                  # list first; the folder ends in /
bun run test:e2e -- src/smoke/sign-in-page.e2e.ts      # one file
bun run test:e2e:scope auth                            # one folder (--list, --deps)
bun run test:e2e -- --grep @smoke
bun test                                               # in apps/playwright, no browser
```

## Read before changing
- [README.md](README.md): clean-clone steps, env, how the suite works.
- [docs/guidelines/testing.md](../../docs/guidelines/testing.md#7-specs-de-navegador): browser spec rules.
- [test-cases/](../../test-cases/README.md): the scenario each journey proves.
