---
title: Lefthook
kind: guide
description: "What Lefthook is, what it owns in a project, which version this guide targets, how it is set up on a Bun project (lefthook.yml with pre-commit, commit-msg, pre-push and post-merge, the commit message script, CI), what skips its hooks, and where its API and rules are. Read before adding git hooks to a project, changing lefthook.yml or deciding what a git hook runs; the rules are TOOL-* in the foundation Tooling."
version: 1.1.0
origin: tc96-claude
local-changes: []
rules: [TOOL, TEST]
aliases:
  - lefthook.yml
  - git hooks
  - pre-commit
  - pre-push
  - commit-msg
  - post-merge
docs: https://lefthook.dev/
mcp: none
---

# Lefthook

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. What skips the hooks
6. Where to look up the API
7. Where the rules are
8. Sources

## 1. Definition

Lefthook is a git hook manager shipped as one Go binary. `lefthook install`
writes a small script into `.git/hooks/` for each hook named in
`lefthook.yml`; git calls that script, and the script runs `lefthook run
<hook>`, which reads `lefthook.yml` at that moment and runs its jobs. Editing
the config needs no reinstall.

## 2. Responsibility

What Lefthook owns in a project:

- Which commands run on each git hook, in which order, and on which files
  (`{staged_files}`, `{push_files}`, `glob`).
- Adding the files a job fixed back to the commit (`stage_fixed`).
- Keeping unstaged changes out of the pre-commit run.

What Lefthook does not own:

- What a hook checks and its budget: [Tooling](../../foundations/tooling.md)
  § 4.
- The linter, the formatter and the type checker it calls: `bun lint`,
  `bun fmt`, `bun check` ([Bun](bun.md)).
- The gate: CI runs the same scripts without Lefthook (`TOOL-06`).
- An agent's edit hook: the plugin's Claude Code hooks. Lefthook's `ai`
  section, which writes `.claude/settings.json`, is not used: that file
  belongs to the project template.

## 3. Version line

Written for Lefthook 2.3 (checked on 2.3.3, released 2026-12-14) with Bun
1.5.0. The `jobs` list is the current form of a hook (since 1.10.0); `commands`
and `scripts` still work, and new configs use `jobs`. `lefthook.yml` pins the
oldest binary it accepts with `min_version`.

## 4. Setup

**Install.** Pin the exact version (`TOOL-05`):

```bash
bun add -d --exact lefthook
```

The package's `postinstall` runs `lefthook install`. Bun 1.5.0 runs it
without an entry in `trustedDependencies`: on a fresh project the hooks were
written and `bun pm untrusted` listed nothing. When no `lefthook.yml` exists,
the install writes an example one; replace it with the file below.

**`lefthook.yml`** at the repository root, for the Bun toolchain:

```yaml
min_version: 2.3.3
output: [execution_out, failure]

pre-commit:
  jobs:
    - name: format
      glob: "*.{ts,tsx,js,jsx,json,css}"
      run: bun fmt --no-script {staged_files}
      stage_fixed: true
    - name: lint
      glob: "*.{ts,tsx,js,jsx}"
      run: bun lint --no-script --fix {staged_files}
      stage_fixed: true

commit-msg:
  jobs:
    - name: conventional commit
      run: bun scripts/commit-msg.ts {1}

pre-push:
  jobs:
    - name: changed
      run: bun run test:changed
    - name: lint changed
      glob: "*.{ts,tsx,js,jsx}"
      run: bun lint --no-script {push_files}

post-merge:
  jobs:
    - name: lockfile changed
      run: "git diff --quiet ORIG_HEAD HEAD -- bun.lock || echo 'bun.lock changed, run: bun install'"
```

What each part does, as checked on the fixture of § 4, "Verified":

- `output: [execution_out, failure]`: a post hook's message reaches the
  terminal only with `execution_out`; with `[failure, summary]` it is
  dropped. The cost is one line per passing tool at commit time.
- `--no-script`: runs Bun's built-in, not a `package.json` script of the same
  name.
- `changed` in `pre-push` runs the project's `test:changed` (`TEST-10`): the
  type check and tests of the local scope. The project layer of `TOOL-12` is
  CI's, and pre-commit carries no type check (`TOOL-08`). A project without
  the script runs its scoped commands here.
- `stage_fixed: true`: the fixed files are added back to the commit
  (`TOOL-08`). A file staged in part keeps its unstaged lines out of the
  commit and in the working tree.
- `glob`: a job whose glob matches no staged file is skipped.
- `{1}`: the path of the message file git hands to `commit-msg`.
- `{push_files}`: the files of the commits being pushed. Inference, from one
  run: on the first push of a branch it is every file the branch holds.
- A `run` value that contains `: ` is quoted, or the YAML does not parse.
- Post hooks only print (`TOOL-09`).

**`scripts/commit-msg.ts`**, the convention check of `commit-msg`:

```ts
const subject = (await Bun.file(process.argv[2]).text()).split('\n')[0]
const header =
  /^(feat|fix|docs|refactor|test|chore|perf|build|ci|style|revert)(\([\w-]+\))?!?: .+/
if (!header.test(subject) || subject.length > 72) {
  process.stderr.write(
    `commit-msg: "${subject}" is not a Conventional Commits header under 72 characters.\n`,
  )
  process.exit(1)
}

export {}
```

It needs `@types/bun` and `"types": ["bun"]` in `tsconfig.json`, as any Bun
script does ([Bun](bun.md) § 4), or the type check fails on it.

**Check the config** after each change:

```bash
bunx lefthook validate
```

**CI.** CI runs the `package.json` scripts, never `lefthook run`
(`TOOL-02`, `TOOL-06`). With `CI` set, as GitHub Actions sets it, the
`postinstall` does not install hooks.

**Worktrees.** The hooks live in the repository's shared `.git/hooks/` and
read `lefthook.yml` from the worktree being committed. A commit in a worktree
with no `node_modules` ran every job, since `bun fmt`, `bun lint` and
`bun check` are part of Bun.

**Personal overrides.** `lefthook-local.yml` merges over `lefthook.yml` for
one developer (run jobs in parallel, wrap a command in a container). It goes
in the global gitignore, and it changes how a check runs, never whether it
runs (`TOOL-07`).

**Verified** with Lefthook 2.3.3 and Bun 1.5.0, on 2026-12-20, on a fresh git
repository with the files above and `[fmt]` and `[lint.rules]` in
`bunfig.toml`:

- a badly formatted staged file was committed formatted;
- a `no-console` error blocked the commit with its diagnostic;
- a subject that is not a Conventional Commits header blocked the commit;
- a type error blocked the push, with `bun check --no-script` as the job;
- on 2026-12-24, with the `changed` job above, a `test:changed` that exits 1
  blocked the push and one that exits 0 let it through;
- a merge that changed `bun.lock` printed the line; a merge that did not,
  printed nothing;
- a file staged in part committed only its staged lines;
- the same commit from a worktree without `node_modules` passed through every
  job.

## 5. What skips the hooks

Each of these runs a commit or a push with no check. `TOOL-07` forbids them
to finish a task; the plugin's guard hook denies them to an agent.

| Mechanism | Effect |
|---|---|
| `git commit --no-verify`, `git commit -n`, `git push --no-verify` | git does not call the hook |
| `LEFTHOOK=0` or `LEFTHOOK=false` | the hook script exits 0 at once |
| `LEFTHOOK_EXCLUDE=<names or tags>` | skips those jobs |
| `skip: true` in `lefthook-local.yml` | skips that job for one developer |
| `git config core.hooksPath <dir>`, `git -c core.hooksPath=...` | git reads hooks from another folder |
| `lefthook uninstall` | removes the hook scripts |

## 6. Where to look up the API

- The configuration reference: [lefthook.dev/configuration](https://lefthook.dev/configuration/);
  the templates of `run` (`{staged_files}`, `{push_files}`, `{all_files}`,
  `{1}`): [run](https://lefthook.dev/configuration/run/).
- The commands (`install`, `run`, `validate`, `check-install`):
  [lefthook.dev/usage](https://lefthook.dev/usage/commands/install/).
- The releases: [GitHub](https://github.com/evilmartians/lefthook/releases).

Lefthook has no MCP server configured in this plugin (`mcp: none`).

## 7. Where the rules are

`TOOL-*`, in [Tooling](../../foundations/tooling.md): what each hook runs, its
budget, post hooks that only print, never bypassing a hook. This guide holds
no rule of its own.

## 8. Sources

- [Lefthook docs](https://lefthook.dev/)
- [jobs](https://lefthook.dev/configuration/jobs/),
  [glob](https://lefthook.dev/configuration/glob/),
  [stage_fixed](https://lefthook.dev/configuration/stage_fixed/),
  [output](https://lefthook.dev/configuration/output/),
  [lefthook-local](https://lefthook.dev/examples/lefthook-local/)
- [`LEFTHOOK`](https://lefthook.dev/usage/envs/LEFTHOOK/),
  [`LEFTHOOK_EXCLUDE`](https://lefthook.dev/usage/envs/LEFTHOOK_EXCLUDE/),
  [`CI`](https://lefthook.dev/usage/envs/CI/)
- [Install from npm](https://lefthook.dev/installation/node/)
- [Releases](https://github.com/evilmartians/lefthook/releases)
