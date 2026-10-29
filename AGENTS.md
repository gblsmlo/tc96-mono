# AGENTS.md

Bun monorepo. Packages: `@tc96/api` (Elysia), `@tc96/admin` (TanStack Start), `@tc96/web` (Astro), `@tc96/users` (domain), `@tc96/database` (infra), `@tc96/env` (infra, env validation), `@tc96/observability` (infra, logging/trace/audit), `@tc96/config` (shared tsconfig). Toolchain: Vite+ (`vp`) for lint, format and build, `bun test` for tests.

## Dev environment tips
- Layout: `apps/*` (api :3000, admin :4000, web :5000), `packages/core/*` (domain), `packages/infra/*` (infrastructure), `packages/config` (shared config).
- Check the `name` field inside each package's `package.json` (`@tc96/<name>`) before using `--filter`; skip the root one.
- Run `bun install` from the root after adding a dependency. Add one to a single package with `bun add <dep> --filter @tc96/<name>`.
- Run everything with `bun run dev`, or one app with `bun run dev:<app>` (`api`, `admin`, `web`).
- Build every app with `bun run build` (parallel), or one with `bun run build:<app>`. Serve a build with `bun run start:<app>` (the web runs `astro preview`).
- The api build bundles `src/index.ts` and `src/db/migrate.ts` into `apps/api/dist` through `buildBunApp` (`@tc96/config/build/bun`). Keep `root: src`: `migrate.ts` finds `drizzle/` through `import.meta.dir`, so the bundle must keep the folder depth.
- Copy the env files once: `cp apps/api/.env.example apps/api/.env && cp apps/admin/.env.example apps/admin/.env`. The api needs Postgres (`docker compose up -d db`).
- Database: `bun run db:generate` and `bun run db:migrate` (api).
- Shared TypeScript config lives in `packages/config`: extend `@tc96/config/tsconfig.base.json` (or `tsconfig.react.json` for React apps).
- `vp dev` and `vp build` run the built-in tools; `vp run <task>` runs a package script. In the admin, `dev` calls `vp`, and `build` runs `apps/admin/build.ts`, which calls `buildViteApp` (`createBuilder` from `vite-plus`, the API behind `vp build`).
- The build runners live in `packages/config/build`: `@tc96/config/build/bun` (`buildBunApp`, `Bun.build` with `target: 'bun'` and `root: src`) and `@tc96/config/build/vite` (`buildViteApp`, `createBuilder` from `vite-plus`). Each app keeps a thin `apps/<app>/build.ts` that names only what is its own (entrypoints, output path), exports its build function and runs it under `import.meta.main`. `test/build.test.ts` checks the output the app's `start` and Dockerfile depend on.
- Biome is gone: lint and format are `vp lint` and `vp check` (oxlint + oxfmt, single quotes, no semicolons, width 120).
- Traces: `docker compose up -d jaeger` and open http://localhost:16686. The api exports spans when `OTEL_EXPORTER_OTLP_ENDPOINT` is set; every log line carries `traceId`/`spanId`, and responses carry `x-trace-id`.

## Environment variables
- One `.env` per deployable app (`apps/<app>/.env`), never one at the root. Bun reads `.env` files from the cwd, and `bun run --filter` sets the cwd to the workspace, so a root `.env` is never loaded. Do not use `--env-file=../../.env`: it switches off the automatic load of the app's own `.env` and does not exist in the container.
- Bun's precedence, last wins: `.env` → `.env.{NODE_ENV}` → `.env.local` → the shell. Without `NODE_ENV`, Bun picks `.env.development`. `NODE_ENV` only selects a file when it comes from the shell, not when it is written inside `.env`.
- Committed: `.env.example` (template) and `.env.test` (test values). Ignored: `.env`, `.env.local`, `.env.*.local`. No `.env.production`: production gets its config from the platform (compose `environment`, ECS), which wins over every file. The images exclude all `.env*` files.
- `bun test` sets `NODE_ENV=test` and loads `.env` → `.env.test` → `.env.test.local`. It skips `.env.local`. Tests must not depend on a developer's `.env`: pass an explicit `source` to `createEnv`, and put fixed values in `.env.test`.
- `bun run` does not pass `.env` to child processes that run on Node. `vp` (admin), `astro` (web) and `drizzle-kit` are Node scripts: the admin gets its `.env` from Nitro (`.env`, `.env.local`, `.env.<mode>`, `.env.<mode>.local`), and `drizzle-kit` gets nothing. Use `bun --bun drizzle-kit …` when it needs `DATABASE_URL`.
- Read variables through `createEnv` from `@tc96/env`, validated once at the app boundary (for example `apps/api/src/env.ts`), not with raw `process.env` in the code.

## Guardrails
- MONO-02: `packages/` never imports `apps/`. The dependency goes `apps → core → infra`.
- `packages/infra` knows no domain: it never imports `packages/core`.
- The `lint` block in `vite.config.ts` enforces both rules. Run `bun run lint` after changing imports.
- Between apps, only `import type` (the admin imports `type App` from the api).
- No `paths` aliases in tsconfig.

## Testing instructions
- There is no CI workflow yet (no `.github/`). The gate is the commands below.
- Run `bun run test` from the root to run every package's `bun test`; from a package root, `bun test`.
- Run one package: `bun run --filter '@tc96/<name>' test`.
- To focus on one test: `bun test -t "<test name>"` or `bun test <path>`.
- Do not use `vp test`: the tests are `bun:test`, not Vitest, so it finds nothing.
- Run `bun run typecheck` for all packages. The web package runs `astro sync && tsc --noEmit`, so `.astro` files are not type-checked.
- After moving files or changing imports, run `bun run lint` to be sure the dependency-direction rules still pass.
- Fix any test, lint or type errors until the whole suite is green.
- Add or update tests for the code you change, even if nobody asked.

## PR instructions
- Title format: [<project_name>] <Title> (for example `[admin] Rename web to admin`).
- Always run `bun run check` (`bun run lint`, `vp check`, `bun run typecheck` and `bun run test`) before committing.
- Use `bun run format` (`vp check --fix`) to fix formatting.
