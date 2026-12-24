---
title: Test scope
kind: guide
description: "Scoped local test runs for a Bun monorepo: one command runs one source folder through a curated map, the full suite stays in CI."
version: 1.0.1
origin: tc96-claude
local-changes: []
defines: TEST-SCOPE
tags:
  - testing
  - bun
  - agent-context
docs:
  - Bazel test targets, Nx and Turborepo project targets
  - Humble and Farley, Continuous Delivery (commit stage)
---

# Guided reference

The method is **regression test selection with a static, curated map** (Bazel test targets, Nx and Turborepo project targets), used in the **commit stage** of a deployment pipeline (Humble and Farley, *Continuous Delivery*). The alternative it is measured against is selection by the import graph (`vitest --changed`, `vitest related`, `nx affected`).

---

This guide scopes the folders inside one workspace. The scope between workspaces, and the command that runs it, are `TEST-08` and `TEST-10` in [testing.md](../foundations/testing.md).

## 1. How to use this doc

### For a human

Read § 2 and § 5 to decide whether a repository should run tests by scope and how. § 6 holds the rules a review can cite.

### For a coding agent

Load § 2, § 3 and § 6 always. Load § 5.2 when watch mode does not rerun, § 5.3 when a scope run is broader or slower than expected, and § 4 when you have to report or compare indicators. § 7 is the contract a scoped-test skill implements.

### Conventions and vocabulary

| Term | Meaning |
| --- | --- |
| scope | one source folder and everything that tests it: its `bun test` files, its story folder, its lint paths |
| derived scope | a scope whose paths come from the folder name alone (`records/dialog` → `packages/ui/src/patterns/records/dialog` and `apps/storybook/src/patterns/records/dialog/`) |
| map | the file that holds only what cannot be derived: dependents and watch files (`scripts/scopes.json`) |
| dependent | another scope whose stories mount this one (a layout mounted by an outlet) |
| indicator | a number a run reports per step: time, files, tests, passed, failed, skipped |

---

## 2. Mental model

```
edit ──► watch rerun (1–40 s) ──► test:scope <folder> (≈1 min) ──► --deps (≈4 min) ──► CI full suite
         same scope, continuous     same scope, once                + declared dependents   both themes, every story
```

- A scope is a **folder**, not a file list. The runner derives the paths; the map only adds what a folder name cannot say.
- Selection is **declared**, not computed. A barrel (`@pkg/ui/patterns`) that most stories import makes every source file "affect" most stories, so a graph-based selection degenerates into the whole suite (§ 5.1).
- Local runs are **budgeted**: one theme project, at most two workers, one Vitest process at a time. The matrix (themes, browsers, every story) belongs to CI.
- Watch mode is the same scope run continuously. It is only as good as the file watcher under it (§ 5.2).

---

## 3. Runner anatomy

A runner that satisfies § 6 has five steps per scope, in this order, and stops nothing on the first failure so the report shows every step:

| Step | Command shape | Skipped when |
| --- | --- | --- |
| lint | `biome check <source> <stories>` | never |
| pure tests | `bun test --isolate <source>` | the folder has no `*.test.ts(x)` |
| repo checks | the boundary and override scripts the repo already has | never |
| plays | `vitest run --project=<one theme> --maxWorkers=2 <stories>/` | the scope has no story folder |
| watch (opt-in) | `vitest --watch …` and `bun test --watch …`, timing the rerun after an edit | not requested |

The map is JSON, one entry per scope that needs more than derivation:

```json
{
  "collection": {
    "dependents": ["calendar", "data-grid", "data-table", "gallery", "kanban", "list-view"],
    "watch": {
      "story": "apps/storybook/src/patterns/collection/behavior.stories.tsx",
      "source": "packages/ui/src/patterns/collection/composition/collection-frame.tsx",
      "lib": "packages/ui/src/patterns/collection/shared/lib/group-runs.ts"
    }
  }
}
```

Vitest browser mode only watches its own root. The config that makes a source edit rerun the plays:

```ts
const workspaceSources = ['packages/ui/src', 'packages/utils/src'].map((f) =>
  path.resolve(dirname, '../..', f),
)

defineConfig({
  plugins: [{ name: 'watch-workspace-sources', configureServer(server) { server.watcher.add(workspaceSources) } }],
  test: {
    forceRerunTriggers: [...configDefaults.forceRerunTriggers, ...workspaceSources.map((f) => `${f}/**`)],
  },
})
```

`forceRerunTriggers` only matters in watch mode and with `--changed`; `vitest run` ignores it.

The reference implementation is `scripts/test-scope.ts` in `gblsmlo/tc96-ui` (PR #575).

---

## 4. Measurement

Every run prints one row per step and a total per scenario:

```
scenario  step        time   ok   files  tests  passed  failed  skipped
declared  biome       0.1s   yes  77
declared  bun test    0.8s   yes  4      19     19      0       0
declared  plays       57.5s  yes  10     50     50      0       0
declared  TOTAL       62.1s
```

- `files`, `tests` and `passed` are the **invariant** indicators: a change to the runner, the map or the config must keep them equal on the same commit. Time is noisy; compare it only under the same machine load (`uptime`).
- Read Vitest counts from `--reporter=json --outputFile.json=<file>`, not from the console.
- Keep the raw JSON of each run outside the repository (`$TMPDIR`), named by scope and timestamp.

---

## 5. Decision trees

### 5.1 "Declared map or import-graph selection?"

```
Does a barrel re-export the scopes, and do stories import it?
  count: grep -rl "from '<barrel>'" <stories root> | wc -l
├─ more than a handful ─► declared map (TEST-SCOPE-05). Graph selection picks every barrel consumer.
└─ no barrel consumers ─► graph selection may work. Measure it first:
     vitest list --project=<one> --changed=<base> --filesOnly --json=<file>
     ├─ selection time > a declared run, or files > the budget ─► declared map
     └─ otherwise ─► graph selection is an option, never the only gate
```

Measured on `tc96-ui`: 371 story files import `@tc96/ui/patterns`; one `CollectionFrame` change made `vitest --changed` spend **485 s** selecting **465 of 1366** story files, most unrelated. The declared scope ran the 10 relevant files in 62 s.

### 5.2 "Watch mode does not rerun"

```
Did the watcher process exit?
├─ yes, "ENOSPC: System limit for number of file watchers reached"
│    count watches per process:
│      for p in /proc/[0-9]*; do c=$(cat $p/fdinfo/* 2>/dev/null | grep -c '^inotify wd'); [ "$c" -gt 500 ] && echo "$c $(cat $p/comm)"; done
│    ├─ an editor holds them ─► exclude node_modules and worktrees from the editor's watcher (files.watcherExclude)
│    └─ the limit is low ─► raise fs.inotify.max_user_watches (needs root)
│    meanwhile: CHOKIDAR_USEPOLLING=1 starts Vitest, but it still will not see sources outside its root
└─ no, it waits forever
     ├─ the edited file is a story ─► check the filter matches it (trailing slash, TEST-SCOPE-02)
     ├─ the edited file is outside the Vitest root (packages/*) ─► TEST-SCOPE-07
     └─ bun test --watch is silent ─► same inotify budget as above
```

Rewriting a file with identical content does trigger a rerun once the file is watched; it is a valid probe that leaves no diff.

### 5.3 "The scope run is broader or slower than expected"

| Symptom | Cause | Fix |
| --- | --- | --- |
| more story files than the folder has | Vitest positional filters match substrings: `patterns/collection` also runs `collection-toolbar` | end every filter in `/` (TEST-SCOPE-02) |
| the whole suite ran | an empty filter list reached Vitest | skip the step when the scope has no stories (TEST-SCOPE-03) |
| every test ran twice | both theme projects ran | pass one `--project` (TEST-SCOPE-04) |
| `--changed` ran everything | `package.json` or a Vite/Vitest config is in the diff | TEST-SCOPE-06 |
| `bun test <folder>` exits 1 with no tests | the folder has no test files | skip the step (TEST-SCOPE-03) |

---

## 6. Normative rules

Rules citable by ID. **There are 15 rules**, the whole `TEST-SCOPE-*` family.

**Convention:** `MUST` / `NEVER` are normative. A violation is a bug, not a matter of style.
**Origin marking:** a rule marked **†** is a decision of this doc, measured on `tc96-ui` but not dictated by a tool's documentation. A review may argue a † rule; the others are tool behavior.

| ID | Rule |
| --- | --- |
| `TEST-SCOPE-01` † | A scope MUST be a source folder whose lint, `bun test` and story paths are derived from its name. The map MUST hold only what derivation cannot say (dependents, watch files); a derivable path in the map is duplication that drifts. |
| `TEST-SCOPE-02` | Story filters passed to Vitest MUST end in `/`. Vitest matches positional filters as substrings, so `src/patterns/collection` also runs `collection-toolbar/` and `collection-pagination/`. |
| `TEST-SCOPE-03` | A scope with no test files or no story folder MUST skip that step and say so. NEVER call `vitest run` with an empty filter list (it runs every project file), and never call `bun test <dir>` on a folder with no tests (it exits 1). |
| `TEST-SCOPE-04` † | A local scope run MUST use one theme or browser project and at most two workers, one Vitest process at a time. The theme matrix and the full story set run in CI. |
| `TEST-SCOPE-05` † | When stories import a barrel that re-exports the scopes, dependents MUST be declared in the map, not inferred from the import graph. Measure the barrel's consumers before choosing (§ 5.1). |
| `TEST-SCOPE-06` | `vitest --changed` selects every test file when a `forceRerunTriggers` match (`package.json`, a Vite or Vitest config) is in the diff. A selection measured on such a diff measures the trigger, not the change. |
| `TEST-SCOPE-07` | In Vitest browser mode, workspace sources outside the Vitest root MUST be added to the dev server's watcher and to `forceRerunTriggers`, or a source edit never reruns a play in watch mode. |
| `TEST-SCOPE-08` | A watch run MUST fail as soon as the watcher process exits, reporting its last output (`ENOSPC`), and NEVER wait out a timeout on a dead process. An `ENOSPC` is diagnosed by counting inotify watches per process before blaming the tool (§ 5.2). |
| `TEST-SCOPE-09` | The map MUST have a test: every listed path exists, every dependent resolves to a scope, a derived scope yields the expected paths, and a folder that is not a scope is rejected. |
| `TEST-SCOPE-10` | Every run MUST report, per step, the time and the files, tests, passed, failed and skipped counts. A change to the runner, the map or the test config MUST keep files, tests and passed equal on the same commit; time is compared only under the same load. |
| `TEST-SCOPE-11` | A scope run NEVER replaces the full gate. The pull request states which scopes ran with which counts and which full gate did not run. |
| `TEST-SCOPE-12` † | The command MUST be listed in the repository's agent guide (`AGENTS.md` or `CLAUDE.md`), and every scope with declared dependents MUST list its own `--deps` command in its folder guide. |
| `TEST-SCOPE-13` † | A scope whose plays take more than about three minutes is not an edit-loop scope. The edit loop MUST run a sub-folder (derivation accepts nested folders such as `properties/display/date`), and the folder run is kept for closing a step. The folder guide names the sub-scope and when the whole folder must run (a shared or hooks change). |
| `TEST-SCOPE-14` | `--deps` MUST follow dependents of dependents (`editable` → `properties` → `checklist`) and stop on a cycle. Only a runtime import makes a dependent: an `import type` changes no rendered output, so `typecheck` covers it, not the plays. |
| `TEST-SCOPE-15` † | When a scope's dependents exceed the local budget, `--deps` MUST stop at the ones that fit, and the folder guide MUST name the rest as CI's. A dependent that re-exports the scope to many consumers (a shared folder) counts all of its consumers. |

### 6.1 The minimum path

1. Decide declared vs graph with § 5.1 (it is declared in any repo whose stories import a barrel).
2. Write the runner with the five steps of § 3, deriving paths (01), filters ending in `/` (02), skips (03), one project and two workers (04).
3. Write the map test (09).
4. Add the watcher config (07) and the fail-fast watch (08) only when the repo wants watch mode.
5. Measure one scope before and after (10), and list the command (12).
6. Size the largest scope: over about three minutes, name its sub-scopes (13); declare runtime dependents transitively (14) up to the budget, and leave the rest to CI in writing (15).

---

## 7. Skill contract

How a skill should consume this doc.

### What to load

```
ALWAYS:   § 2 (mental model)   § 3 (runner anatomy)   § 6 (rules)

WHEN SETTING UP scoped runs in a repository without them:
          § 5.1 (measure the barrel first)   § 6.1

WHEN ADDING or changing a scope, a dependent or a watch file:
          § 3 (map shape)   TEST-SCOPE-01, -05, -09, -14, -15

WHEN A SCOPE is large (over about three minutes of plays):
          TEST-SCOPE-13

WHEN REFACTORING the runner, the map or the test config:
          § 4   TEST-SCOPE-10 (indicators before and after)

WHEN WATCH MODE does not rerun:
          § 5.2   TEST-SCOPE-07, -08

WHEN A RUN is broader or slower than expected:
          § 5.3

DO NOT:   invent a Vitest or bun flag — check it with `<tool> --help` or the docs
          adopt graph selection without the § 5.1 measurement
          raise worker counts or add the second theme to a local run
```

### How to cite

> `TEST-SCOPE-02` — `stories: ["src/patterns/collection"]` has no trailing slash, so the run also picks `collection-toolbar/` and `collection-pagination/` (20 files instead of 10).

### Invariants the skill must enforce

- No derivable path in the map (01).
- No Vitest filter without a trailing `/` (02), and no Vitest call with an empty filter (03).
- A refactor reports the indicators of § 4 before and after on the same commit (10).
- The skill never runs both theme projects or more than two workers locally (04).

---

## Sources consulted

- Vitest 4.1 CLI (`vitest --help`, `vitest list --help`): `--changed`, `--filesOnly`, `--json`, `--project`, `--maxWorkers`, positional filters.
- Vitest config: `forceRerunTriggers` and `configDefaults`.
- Vite dev server: `server.watcher` (chokidar) and the `configureServer` plugin hook.
- Bun 1.4 `bun test --help`: `--changed`, `--watch`, `--isolate`.
- Linux `inotify(7)`: `fs.inotify.max_user_watches`, `/proc/<pid>/fdinfo`.

### Measured on `gblsmlo/tc96-ui` (2026-11-26, 4 cores)

| Run | Time | Story files | Plays |
| --- | --- | --- | --- |
| declared `collection` | ≈61 s | 10 | 50/50 |
| declared `collection --deps` | 242 s | 57 | 296/296 |
| `vitest --changed main`, selection only | 485 s | 465 of 1366 | not run |
| watch rerun, story edit | 14–21 s | 1–2 | – |
| watch rerun, `packages/ui` edit (after TEST-SCOPE-07) | 41.5 s | 10 | 50/50 |
| watch rerun, `bun test` lib edit | 1.0 s | 4 | 19/19 |

| declared `properties` | 419 s | 108 | 631/631 |
| declared `properties --deps` (checklist) | 435 s | 114 | 672/672 |
| declared `properties/display/date` (sub-scope) | 47 s | 6 | 46/46 |
| watch `properties/display/date`: story, source, `bun test` reruns | 11.9 s, 21.2 s, 0.1 s | 1, 6, 2 | 31, 46, 4 |

`properties` has 47 block consumers (197 story files, 495 stories), 22 of them through `blocks/data/shared/properties`; `record-group` imports only a type. Those numbers are the source of `TEST-SCOPE-13` to `-15`.

Before `TEST-SCOPE-07`, a `packages/ui` edit never reran (900 s timeout). Before the editor exclusion of § 5.2, Cursor held 119,827 of 120,316 inotify watches and both watch modes failed.

### What was not verified

- Graph selection in a repository without barrel consumers.
- Watch mode on macOS (FSEvents) and Windows.
- Turborepo or Nx task graphs as the scope source.
