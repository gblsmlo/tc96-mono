---
title: Tooling
kind: foundation
version: 1.2.0
description: "How a project lints, formats and type checks its code, and where those checks run: when a file is edited, in git hooks (pre-commit, commit-msg, pre-push, post-checkout, post-merge) and in CI, for people and for coding agents. The TOOL-* rules, tool-agnostic. Read before choosing a linter or formatter, writing a git hook or a CI check step, or wiring an agent's edit hook."
origin: tc96-claude
local-changes: []
defines: TOOL
rules: [TEST, CI]
aliases:
  - lint
  - format
  - git hooks
  - pre-commit
  - pre-push
---
# Tooling

The commands a project runs are in its `AGENTS.md`; how one tool applies
these rules is in `stack/`.

## Contents

1. Where the checks run
2. Rules (`TOOL-*`)
3. Choosing a toolchain
4. What each git hook runs
5. Coding agents
6. Antipatterns
7. History

## 1. Where the checks run

A toolchain is the linter, the formatter and the type checker a project uses.
Its checks run at four points; each point is cheaper to fail at than the next.

| Point | Who triggers it | Checks | Changes files | Blocks |
|---|---|---|---|---|
| Edit | an agent's edit hook, or the editor | the edited file: format, safe lint fixes, its type errors, what is left | yes | the agent sees what is left |
| Task end | an agent's stop hook | the local scope (`TEST-08`): type check and tests | no | the agent's finish |
| Git | `git commit`, `git push` | at commit, the staged files; at push, the type check and tests of the local scope and the lint of the changed files | yes at commit, no at push | the commit or the push |
| CI | every push to a pull request | every check, on the scope of the event (`CI-03`) | no | the merge |

Type checking has its own three layers across these points (`TOOL-12`).

CI is the gate. The earlier points exist so a failure is found while its cause
is still in mind; none of them replaces the next.

## 2. Rules (`TOOL-*`)

- **`TOOL-01` One formatter per repository.** Two formatters on the same files
  rewrite each other's output, and the diff fills with lines nobody changed. A
  monorepo has one formatter at its root.
- **`TOOL-02` Local runs and CI call the same scripts.** Lint, format check and
  type check are `package.json` scripts; a git hook, an agent hook and CI call
  those scripts or the same command on fewer files. A check that exists only
  in CI fails late; a check that exists only locally is skipped.
- **`TOOL-03` A command that verifies never writes.** CI and every "check"
  script run without fix or write flags. A command that fixes before it
  reports proves nothing.
- **`TOOL-04` A rule is silenced only with a reason.** Turning a rule off in
  the config needs a decision record; a suppression comment carries its
  reason on the same line. An agent never silences a rule to make a check
  pass: it fixes the code or reports the rule.
- **`TOOL-05` The toolchain version is pinned.** The lockfile or the runtime's
  version file fixes it. An upgrade reruns one planted case per custom rule
  before a green run counts, because rule names, defaults and fixes change
  between versions.
- **`TOOL-06` A git hook is a shortcut, not the gate.** CI repeats every check
  a hook runs. Hooks are skipped by commits made through an API or a web
  editor, and by clones that never installed them.
- **`TOOL-07` Nobody bypasses a git hook to finish a task.** No flag,
  environment variable or `core.hooksPath` change that skips the hooks, by a
  person or an agent. A hook that is wrong is fixed in its own commit; until
  then, the failure is reported, not hidden.
- **`TOOL-08` The pre-commit hook checks only the staged files.** It formats
  them, applies safe fixes, adds the fixed files back to the commit and stays
  under the project's budget (default 5 s). Whole-repository checks go to
  CI.
- **`TOOL-09` A post hook never fails and never installs.** `post-checkout`,
  `post-merge` and `post-rewrite` print the command to run (install, generate)
  and exit 0. A post hook that fails cannot undo the checkout or the merge it
  follows; one that installs reaches the network on every branch switch.
- **`TOOL-10` A hook is non-interactive, quiet on success, short on failure.**
  It never prompts, prints nothing when it passes, and on failure prints the
  first diagnostics and the command to rerun. A person cannot see a hundred
  lines; an agent cannot answer a prompt.
- **`TOOL-11` A tooling change is its own commit.** A new rule, a changed
  formatter option or a version upgrade lands apart from feature code, so its
  effect on the codebase is one reviewable diff.
- **`TOOL-12` Type checking runs in three layers, each asking its own
  question.** File: the edit hook checks the edited file without following
  its imports and reports only that file's errors ("is this file sound?").
  Scope: the agent's stop hook and pre-push check the local scope (`TEST-08`)
  ("did the change break who uses it?"). Project: CI checks what the local
  scope left out, up to every package (`CI-03`) ("is the whole coherent?").
  A layer never widens into the next one: the file layer never checks the
  project, the scope layer never checks what `TEST-08` leaves to CI, and the
  stop hook runs again only when the code changed since it last passed. Each
  layer runs the project's `typecheck` script or the same checker on fewer
  files (`TOOL-02`): the file layer runs where that script is a checker that
  takes one file; the scope layer runs the project's command for the scope
  (`TEST-10`) and, without one, checks a package that has no `typecheck`
  script with the toolchain's own checker.

## 3. Choosing a toolchain

Ask in order; the first answer that settles it wins, and the choice is a
decision record.

```
Does the repository already lint and format with one toolchain?  → keep it
Does the runtime ship its own linter, formatter and checker?      → prefer it: one dependency less
Would the toolchain bring a second test runner or runtime?        → reject it
Does the team need a stable release line today?                   → the toolchain that declares one
```

The tools that answer these questions, and when to pick each, are in
`stack/`.

## 4. What each git hook runs

| Hook | Runs | Budget | On failure |
|---|---|---|---|
| `pre-commit` | format and safe lint fixes on the staged files, then add them back (`TOOL-08`); a scan of the staged diff for secrets | 5 s | blocks the commit |
| `commit-msg` | the message follows the project's commit convention | 1 s | blocks the commit |
| `pre-push` | type check and tests of the local scope, by the project's command for it (`TEST-10`); lint of the files changed against the default branch | 60 s | blocks the push |
| `post-checkout`, `post-merge`, `post-rewrite` | when the lockfile or a generator's input changed, print the command to run (`TOOL-09`) | 1 s | never blocks |

The budgets are defaults; a project writes its own next to its commands in
`AGENTS.md`. A hook over budget moves work to the next point, it does not grow.

Hooks are installed by a script of the repository (`prepare` or the hook
manager's install), so a fresh clone gets them with the first install.

## 5. Coding agents

An agent edits many files fast and reads every line a tool prints, so the
checks reach it at edit time and in a short form.

- The agent's edit hook formats and fixes only the file just edited, and
  returns what is left (`TOOL-02`, `TOOL-10`). A repository-wide format at the
  end mixes unrelated lines into the diff.
- The edit hook runs the toolchain the project declares and stays silent when
  the project declares none. One edit hook per project.
- The edit hook also type checks the file just edited, and the stop hook type
  checks and tests the local scope before the agent finishes (`TOOL-12`,
  `TEST-08`). Both stay silent when they pass (`TOOL-10`).
- A command that would skip the git hooks is denied by a hook, not by an
  instruction (`TOOL-07`).
- An agent that edits the lint or format config is asked first (`TOOL-04`).
- A failing git hook is a finding: the agent fixes the cause, or stops and
  reports the hook.
- Hooks resolve paths from the repository root of the current worktree, never
  from the main checkout, so parallel agents in worktrees each check their own
  tree.
- The stop hook and pre-push share one scope (`TEST-10`), so parallel sessions
  on one machine do not each run the whole suite.

## 6. Antipatterns

| Antipattern | Instead |
|---|---|
| A linter and a formatter that both format | one formatter (`TOOL-01`) |
| CI runs `lint --fix` and passes | CI verifies without writing (`TOOL-03`) |
| `--no-verify` because the hook is slow | move the slow check to pre-push or CI (`TOOL-08`) |
| A suppression comment with no reason, added to make the agent's run green | fix the code or report the rule (`TOOL-04`) |
| `post-merge` runs the install | print the command (`TOOL-09`) |
| The whole test suite in pre-commit | the local scope in pre-push (`TOOL-08`, `TEST-08`) |
| A rule upgrade inside a feature pull request | its own commit (`TOOL-11`) |
| The whole project type checked on every edit | the edited file at edit, the local scope at task end and at push, the project in CI (`TOOL-12`) |

## 7. History

### 1.2.0

`TOOL-12`: pre-push joins the scope layer, and the project layer is CI's. The
scope layer runs the project's `test:changed` when it has one (`TEST-10`).
`TOOL-08` sends whole-repository checks to CI only. §§ 1, 4, 5 and 6 follow.

#### What a project must change

1. In the pre-push hook, replace the type check of the project and the tests
   of the changed packages by `bun run test:changed` (`TEST-10`).
2. Check that CI type checks every package on the events that run everything
   (`CI-03`): no local step does any more.

### 1.1.0

`TOOL-12`: type checking in three layers (file, scope, project). § 1 adds the
task-end point and says what push checks; § 4 says pre-push type checks the
project; § 5 adds the type check of the edit and stop hooks.

#### What a project must change

1. Keep a `typecheck` script; the edit hook type checks a file when that
   script is `bun check`.
2. Declare a workspace package's dependencies on other workspace packages in
   its `package.json`, so the scope layer finds its dependents.

### 1.0.0

First version.
