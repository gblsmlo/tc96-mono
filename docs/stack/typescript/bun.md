---
title: Bun
kind: guide
description: "What Bun is, what it owns in a project, how it and its test runner are set up, where to look up its API, and the BUN-* rules for the runtime, the package manager, the bundler and deploy. Read before adding Bun to a project, writing its CI or Dockerfile, or touching bunfig.toml; the bun test rules are in the skill bun-test."
version: 2.0.2
origin: tc96-claude
local-changes: []
defines: [BUN-CORE, BUN-RT, BUN-PKG, BUN-BUILD, BUN-SYS, BUN-HTTP, BUN-DATA]
aliases:
  - bun test
  - bunfig.toml
  - bun.lock
docs: https://bun.com/docs
mcp: none
---

# Bun

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. Where to look up the API
6. What this guide keeps
7. Rules: the binary and the runtime (`BUN-CORE-*`, `BUN-RT-*`)
8. Rules: packages (`BUN-PKG-*`)
9. Rules: build (`BUN-BUILD-*`)
10. Rules: shell, compatibility and deploy (`BUN-SYS-*`)
11. Rules: server and data (`BUN-HTTP-*`, `BUN-DATA-*`)
12. Where the test rules are
13. Removed rules
14. Sources

## 1. Definition

Bun is a JavaScript and TypeScript runtime shipped as one binary that is also
a package manager, a test runner (`bun test`) and a bundler. It runs
TypeScript and JSX without a build step and without checking types. The
`Bun` global, `bun:test`, `bun:sqlite` and `bun:ffi` exist only under Bun;
`node:*` modules and web globals are reimplemented.

## 2. Responsibility

What Bun owns in a project:

- Running the code: scripts, the server process, workers and subprocesses.
- Installing packages: `bun.lock`, workspaces, catalogs, lifecycle scripts.
- Running the tests: `bun test`, its preload and its coverage gate.
- Bundling and single-file executables, when the project builds with Bun.

What Bun does not own:

- Type checking: an explicit step (`BUN-CORE-02`).
- The HTTP framework: Elysia, on top of `Bun.serve`.
- Database access: Drizzle; the rules here cover raw `bun:sqlite` and
  `Bun.sql`.
- What a test proves and at which level:
  [Testing](../../foundations/testing.md).

## 3. Version line

The rules are written for Bun 1.5 (checked on 1.5.0, 2026-12-19). Runner
flags and defaults change between minors, so a project pins the version it
runs: `.bun-version`, or `packageManager` in the root `package.json`, read by
`oven-sh/setup-bun` in CI. Node.js compatibility is published per module and
measured against a Node.js major ([Node.js
compatibility](https://bun.com/docs/runtime/nodejs-compat)).

## 4. Setup

**Install and types.**

- Pin the Bun version (§ 3); CI installs it with `oven-sh/setup-bun` and that
  version.
- `bun add -d @types/bun`. From TypeScript 6.0, `"types": ["bun"]` in
  `compilerOptions` too: a package in `node_modules/@types` counts only when
  `types` lists it.
- `tsconfig.json`: `"strict": true`, `"exactOptionalPropertyTypes": true`
  (`TFEST-01`), `"lib": ["ESNext"]`, `"moduleResolution": "bundler"`,
  `"noEmit": true`, and `"jsx": "react-jsx"` where JSX is used.

**Scripts.**

```json
{
  "scripts": {
    "test": "bun test",
    "test:ci": "bun test --coverage",
    "typecheck": "bun check"
  }
}
```

`bun check` type checks; `tsc --noEmit` does the same where the project keeps
`tsc`. `test` takes no flag: its settings live in `bunfig.toml`.

**`bunfig.toml`** at the project root, next to `package.json`. A copy at
`$HOME/bunfig.toml` (no dot) is never read.

```toml
[install]
linker = "isolated"                 # BUN-PKG-10

[test]
preload = ["./test/setup.ts"]
coverageReporter = ["text", "lcov"]
coverageThreshold = { lines = 0.85, functions = 0.85 }
```

**Components under `bun test`.** Install `@happy-dom/global-registrator` and
the `@testing-library/*` packages as devDependencies; register the DOM in a
first preload and the matchers and `cleanup()` in a second
(`BUN-TEST-25`, `BUN-TEST-26`):

```toml
[test]
preload = ["./test/happydom.ts", "./test/testing-library.ts"]
```

**CI.**

```yaml
- uses: oven-sh/setup-bun@v2
  with:
    bun-version-file: .bun-version
- run: test -f bun.lock      # --frozen-lockfile passes when bun.lock is missing
- run: bun ci                # BUN-PKG-02
- run: bun run typecheck     # BUN-CORE-02
- run: bun run test:ci
```

## 5. Where to look up the API

- The official docs: [bun.com/docs](https://bun.com/docs); the test runner:
  [bun.com/docs/test](https://bun.com/docs/test); per-module Node.js status:
  [Node.js compatibility](https://bun.com/docs/runtime/nodejs-compat).
- The API reference: [bun.com/reference](https://bun.com/reference).

Bun has no MCP server of its own configured in this plugin (`mcp: none`).

## 6. What this guide keeps

No skill applies the runtime, the package manager or the bundler, so their
rules stay here (`KNOW-14`). A rule stays when it changes what gets written,
in one of three ways; each carries its kind in brackets.

- **[decision]** The project picks one of several valid options.
- **[trap]** A failure that is silent, or only shows in CI, in production or
  under load, and that the docs do not prevent.
- **[hook]** A hook enforces the rule.

Correct use of the API, whose mistakes fail loudly (a `ReferenceError`, a
build error, a crash at start), is left to the docs. The rules removed on that
ground are listed in § 13.

## 7. Rules: the binary and the runtime (`BUN-CORE-*`, `BUN-RT-*`)

- **`BUN-CORE-02`** [trap] Type check in CI as its own step (`bun check` or
  `tsc --noEmit`). Why: Bun runs TypeScript without checking it, so a type
  error ships green.
- **`BUN-CORE-03`** [decision] A PR that adds `jest`, `ts-node`, `nodemon` or
  `dotenv` states in its body why the built-in does not serve. The bundler is
  outside this rule: Bun or Vite is a real trade-off.
- **`BUN-CORE-06`** [trap] Automation (scripts, CI, Dockerfile) runs a
  `package.json` script as `bun run <script>`. Why: `bun <script>` runs the
  built-in command of the same name instead (`bun test`, `bun build`).
- **`BUN-CORE-07`** [trap] Runtime flags (`--watch`, `--hot`, `--bun`,
  `--preload`, `--no-env-file`) go before the subcommand, subcommand flags
  (`--filter`, `--frozen-lockfile`) after it. Why: a flag after the script or
  package name is handed to that script, and Bun never applies it.
- **`BUN-RT-03`** [trap] Check that a file exists with `await file.exists()`.
  Why: `Bun.file(path).size` is `0` for a missing file too.
- **`BUN-RT-05`** [decision] A production secret never comes from a `.env`
  file the runtime loads; the orchestrator's environment supplies it.
- **`BUN-RT-06`** [decision] Parse the environment with a schema at startup
  and pass the parsed config inward. Why: a type declared through interface
  merging promises a variable nobody checked.
- **`BUN-RT-07`** [trap] Escape a literal `$` in a `.env` value with `\`.
  Why: Bun expands `$NAME` in `.env` values, so a password loses its tail.
- **`BUN-RT-08`** [trap] A server handler never calls `Bun.spawnSync` or a
  `*Sync` API of `node:fs`. Why: it blocks the event loop of the whole
  process, which shows only under load.
- **`BUN-RT-09`** [trap] Give a subprocess of unbounded duration a `timeout`
  or a `signal`. Why: a hung child holds the request or the job forever.
- **`BUN-RT-10`** [trap] Hash passwords with `Bun.password`; `Bun.hash` never
  touches a password, token or secret. Why: `Bun.hash` is not cryptographic,
  and nothing warns.
- **`BUN-RT-11`** [trap] Never `--hot` where the result needs clean state
  (tests, jobs, startup checks); use `--watch`. Why: `--hot` keeps module
  state across reloads.
- **`BUN-RT-12`** [trap] Production runs with `node_modules` present or with
  `--no-install`. Why: otherwise auto-install resolves missing packages from
  the network at runtime.

## 8. Rules: packages (`BUN-PKG-*`)

- **`BUN-PKG-01`** [decision] Commit `bun.lock`.
- **`BUN-PKG-02`** [trap] CI installs with `bun ci` (=
  `bun install --frozen-lockfile`). Why: plain `bun install` rewrites the
  lockfile and never fails on drift.
- **`BUN-PKG-03`** [decision] A PR that adds to `trustedDependencies` pastes
  the output of `bun pm untrusted` showing the command it allows.
- **`BUN-PKG-04`** [trap] A declared `trustedDependencies` lists again the
  packages of the default list the project still needs. Why: the declared
  list replaces the default, and the dropped postinstall fails later.
- **`BUN-PKG-05`** [trap] Remove installed devDependencies with
  `bun prune --production`. Why: `--production` skips them on install but
  leaves those already in `node_modules`.
- **`BUN-PKG-06`** [decision] A version shared by several packages of a
  monorepo comes from a catalog, not from each `package.json`.
- **`BUN-PKG-07`** [trap] Publish only through `bun publish` or
  `bun pm pack`. Why: they replace `catalog:`; another tool ships it as is
  and the package will not install.
- **`BUN-PKG-08`** [trap] `overrides` and `resolutions` go in the root
  `package.json`. Why: Bun ignores them in a workspace.
- **`BUN-PKG-09`** [trap] Run `bun patch <pkg>` before editing a package in
  `node_modules`. Why: a direct edit changes the global cache that every
  project shares.
- **`BUN-PKG-10`** [trap] A project whose build depends on the
  `node_modules` layout declares `linker` in `bunfig.toml`. Why: the default
  changes with `configVersion` and with workspaces.
- **`BUN-PKG-11`** [decision] `bunx` in CI or in a committed script pins the
  version, or the package is a devDependency run through `bun run`.
- **`BUN-PKG-12`** [decision] The root `package.json` of a monorepo is
  `"private": true` and lists only the tooling the repository runs, never a
  dependency a package imports.

## 9. Rules: build (`BUN-BUILD-*`)

- **`BUN-BUILD-01`** [trap] A build script lets the `AggregateError` of
  `Bun.build` propagate, or exits non-zero. Why: a caught error ends a broken
  build in success.
- **`BUN-BUILD-02`** [trap] Produce `define` values with `JSON.stringify`.
  Why: the value is inlined as code text, so `"1.0"` becomes a number and
  `"on"` an undefined identifier.
- **`BUN-BUILD-03`** [trap] Every production build declares `target`. Why:
  the default changes resolution with the shebang or the format, and code
  that uses `Bun.*` built for `node` fails only at runtime.
- **`BUN-BUILD-05`** [decision] A library published to a registry is built
  with `packages: "external"`.
- **`BUN-BUILD-06`** [decision] A production browser bundle uses
  `sourcemap: "external"` and sends the map to the error collector, never
  `"inline"`.
- **`BUN-BUILD-08`** [trap] Call `import.meta.hot` APIs in full
  (`import.meta.hot.accept()`), never through a variable. Why: only the full
  form is removed from the production build.
- **`BUN-BUILD-09`** [trap] A fullstack app deploys an AOT build
  (`bun build --target=bun --production`) or `development: false`. Why: the
  dev server runs in production without a word.

## 10. Rules: shell, compatibility and deploy (`BUN-SYS-*`)

- **`BUN-SYS-01`** [decision] An external command with a runtime value uses
  `Bun.$` interpolation; new code never builds a string for
  `child_process.exec`.
- **`BUN-SYS-02`** [trap] Outside input never goes inside an `sh -c` or
  `bash -c` run through `Bun.$`. Why: the escaping of `Bun.$` stops at that
  shell.
- **`BUN-SYS-03`** [trap] A runtime argument to an external program is
  refused when it starts with `-`, or follows `--`. Why: escaped, it still
  reaches the program as a flag.
- **`BUN-SYS-04`** [trap] Call `.nothrow()` on a command, never
  `$.nothrow()` or `$.throws(false)` at global scope. Why: the global form
  hides every failed command in the process.
- **`BUN-SYS-05`** [decision] `bun:ffi` and `cc()` stay out of production
  paths: the docs call them experimental and point to Node-API.
- **`BUN-SYS-06`** [trap] Send trace and request ids in the message to a
  `Worker`. Why: `AsyncLocalStorage` does not cross into it.
- **`BUN-SYS-07`** [decision] A move from Node lists the `node:*` modules the
  code and its dependencies use (`bun why` finds who brings each) and checks
  each on the compatibility page; "works in Node" is not evidence, and a
  partial module runs the happy path only.
- **`BUN-SYS-09`** [trap] Observability never relies on `createHook`,
  `executionAsyncId` or `eventLoopUtilization()`. Why: under Bun they are
  stubs that return `0`.
- **`BUN-SYS-11`** [trap] A container service handles `SIGTERM` and `SIGINT`
  by draining the server (`await server.stop()`), then calls
  `process.exit()`. Why: without the listener in-flight requests are cut;
  without the exit the process waits for the orchestrator's kill.
- **`BUN-SYS-12`** [decision] A production image installs with
  `bun install --frozen-lockfile --production`, runs as `USER bun`, gets its
  config from the orchestrator with `--no-env-file` in the `ENTRYPOINT`, and
  never contains a `.env` file.

## 11. Rules: server and data (`BUN-HTTP-*`, `BUN-DATA-*`)

These apply to `Bun.serve`, `bun:sqlite` and `Bun.sql` used directly; an app
on Elysia or Drizzle follows their rules.

- **`BUN-HTTP-01`** [decision] A new server declares its routes in `routes`;
  `fetch` holds no routing by pathname, except a `fetch` that only calls
  `server.upgrade`.
- **`BUN-HTTP-04`** [trap] A streaming or SSE response calls
  `server.timeout(req, 0)`, and each SSE event ends in `\n\n`. Why: the
  10-second `idleTimeout` cuts the stream mid-response, and an event without
  the blank line is never dispatched.
- **`BUN-HTTP-07`** [trap] Authenticate and authorize a WebSocket before
  `server.upgrade`. Why: after the `101` there is no HTTP response to refuse
  with.
- **`BUN-HTTP-10`** [trap] `development` is off in production, as a boolean
  and as an object, and the `error` handler never puts `error.stack` in the
  body. Why: both publish internals.
- **`BUN-DATA-01`** [trap] Open `new Database()` with `strict: true`, and
  `safeIntegers: true` when a column may pass 2^53. Why: the defaults accept
  a missing parameter and truncate large integers.
- **`BUN-DATA-03`** [trap] A runtime value enters SQL only as a parameter
  (`$name` or `?` in `bun:sqlite`, `${}` inside the `sql` tag). Why: anything
  else is injection.
- **`BUN-DATA-07`** [trap] Inside `sql.begin`, every query goes through the
  `tx` it receives. Why: the global `sql` takes another pooled connection,
  outside the transaction.
- **`BUN-DATA-09`** [trap] A connection to a remote database sets `ssl`.
  Why: `Bun.sql` defaults to `"disable"`.
- **`BUN-DATA-12`** [decision] A query result that crosses the HTTP boundary
  is parsed by a schema: the driver's type is declared, not checked.

## 12. Where the test rules are

`BUN-TEST-*`: the skill `bun-test`, which writes, fixes and reviews tests run
by `bun test`, their preload, their `bunfig.toml [test]` and their CI step.

## 13. Removed rules

Removed in 2.0.0: their mistakes fail loudly and the docs teach them, or
another rule covers them.

- `BUN-CORE-01` Code that uses `Bun` runs under `bun`: a `ReferenceError`.
- `BUN-CORE-04` No `require()` of a module with top-level `await`: an error
  at load.
- `BUN-CORE-05` Check Node.js claims on the compatibility page: folded into
  `BUN-SYS-07`.
- `BUN-RT-01` Directory operations through `node:fs`.
- `BUN-RT-02` `Bun.file()` is lazy.
- `BUN-RT-04` Close a `FileSink` with `.end()`.
- `BUN-BUILD-04` No `Bun.*` in a `node` build: folded into `BUN-BUILD-03`.
- `BUN-BUILD-07` Anchor plugin filters.
- `BUN-BUILD-10` `--target` for a cross-compiled binary: it refuses to run.
- `BUN-BUILD-11` Macro arguments known at build time: a build error.
- `BUN-SYS-08` Ciphers BoringSSL lacks: an error at call.
- `BUN-SYS-10` JSON serialization for Bun to Node IPC.
- `BUN-TEST-07` DOM registration in a preload: folded into `BUN-TEST-25`.
- `BUN-TEST-08` `test.only` needs `--only`.
- `BUN-TEST-12` `expect.extend` for jest-dom: the matcher is missing at once.
- `BUN-TEST-16` `retry` with `repeats`.
- `BUN-TEST-22` `onTestFinished` in a concurrent test.
- `BUN-TEST-29` `--reporter-outfile` with JUnit.

Removed in `bun-test` 3.0.0, checked on Bun 1.5.0: the behavior they
described does not happen.

- `BUN-TEST-14` `seed` only with `randomize`: Bun refuses to load a
  `bunfig.toml` with `seed` alone.
- `BUN-TEST-20` `setSystemTime` because `useFakeTimers` leaves `Date`: fake
  timers move `Date` too. Resetting the clock is `BUN-TEST-34`.
- `BUN-TEST-27` the `text` reporter beside `coverageThreshold`: the threshold
  fails the run with any reporter, `--parallel` included.

## 14. Sources

- [Bun docs](https://bun.com/docs)
- [bunfig.toml](https://bun.com/docs/runtime/bunfig)
- [Test runner](https://bun.com/docs/test)
- [Node.js compatibility](https://bun.com/docs/runtime/nodejs-compat)
