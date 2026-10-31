# 0007. The parttens registry's output is generated code: never hand-edited, unformatted, outside layer size, with imports that only go down

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** delivery plan `.specs/delivery/2026-10-31-get-started-baseline/plan.md` §4 (L1b); PRD AC-53
- **Supersedes:** none

## Context

The template ships its design system as five packages that the admin and the web share: `@tc96/utils`, `@tc96/ui`,
`@tc96/elements`, `@tc96/helpers` and `@tc96/patterns`. Most of their code is written by the parttens registry CLI
(`bunx @tc96/parttens add`), which writes files from the registry into `packages/{patterns,elements,helpers}/src`.
The owner decided that every pattern of the registry is installed. A fork starts with the whole set and prunes later.

Three questions arise once a CLI writes code into the repository:

- May a person edit that code?
- Do the formatter and a layer's size budget apply to it?
- Who keeps its imports in order?

The template's formatter (`vp check`, oxfmt) would rewrite the registry's style. A layer's size budget would count
thousands of lines nobody wrote. The lint block in `vite.config.ts` is the template's only enforcer of import
direction. `AGENTS.md` forbids `paths` aliases, so imports between these packages resolve by package name.

## Decision

We will treat everything `bunx @tc96/parttens add` writes into `packages/{patterns,elements,helpers}/src` as
generated code. In detail:

1. **Never hand-edited.** A change to a generated file goes into the registry and returns through a new
   `bunx @tc96/parttens add`. A fix the template needs before the registry ships one is made in configuration (a lint
   or typecheck exception scoped to that file, in `vite.config.ts` or the package's `tsconfig.json`), never by editing
   the file.
2. **Excluded from formatting.** `fmt.ignorePatterns` in `vite.config.ts` lists
   `packages/{patterns,elements,helpers}/src/**`, so `vp check` and `bun run format` never rewrite them, and a
   reinstall shows only the registry's own changes.
3. **Excluded from layer size.** A delivery layer's size counts hand-written lines only. Registry output is reported
   as generated and does not count.
4. **Imports go down only.** `@tc96/patterns` → `@tc96/elements` → `@tc96/ui` → `@tc96/utils`. `@tc96/helpers`
   imports no React (`react`, `react-dom`, `react/*`) and no React layer. Generated code is not excluded from lint: one
   `no-restricted-imports` override per package in the `vite.config.ts` lint block refuses an import that goes up.
5. **Every pattern installed** (the owner's decision). The installed set equals the registry's published index.

**Axis that decided it:** boundary. Generated code and hand-written code have different owners: the registry owns
one, the template owns the other. Formatting, size and editing follow the owner, while import direction holds for
both, because the apps depend on it.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Allow local edits to registry output | The next `add` overwrites them, or an edited file stops matching its source silently. Nobody can tell a deliberate patch from drift. |
| Format the output with the template's formatter | Every reinstall shows a formatting diff over the whole tree, which hides the registry's real changes. |
| Count registry output in the layer's size | A layer of about 250 hand-written lines would read as thousands. The size budget would stop saying anything about review cost. |
| Exclude the output from lint as well | An upward import in a pattern would reach the apps unchecked. Direction is the one rule that must hold for generated code too. |
| Install only the patterns the template's screens use (owner's alternative) | The owner chose the whole set. A fork gets every pattern without a second registry run, and prunes what it does not use. |
| Copy the registry output into each app | Two apps (admin, web) consume it. Two copies would drift, and a fix would land twice. |

## Consequences

- **Gains:**
  - A reinstall is a clean diff of the registry's changes.
  - Reviewers read only hand-written code, and layer size keeps meaning review cost.
  - Import direction holds over the whole design system, generated part included.
- **Costs:**
  - A bug in a pattern waits for a registry release, or is held by a scoped config exception that someone must
    remove later `(proposed)`.
  - Five new workspace packages outside `packages/core` and `packages/infra`. Root `workspaces` and the lint globs must
    include them.
  - The registry's dependencies (base-ui, cva, lucide, motion) land in the packages that use them, all installed
    because every pattern is.
  - The registry's import specifiers must resolve as package names, since `paths` aliases are forbidden. The root
    `components.json` and the CLI-only root `tsconfig.json` carry that mapping `(proposed)`.
  - Test cost: static lint checks and one check against the registry index. Nothing above static, except the
    index check, which reads the registry.
- **Verifiable invariants:**
  - An upward import fails. Static: planted `utils → ui`, `ui → elements`, `elements → patterns` and
    `helpers → react` each fail `bun run lint`, and `patterns → utils` passes (L1b C04).
  - Registry output is not formatted. Static: `fmt.ignorePatterns` in `vite.config.ts` contains
    `packages/{patterns,elements,helpers}/src/**`, so `vp check` passes on an unformatted generated file.
  - Every pattern is installed. Static against the registry's published index: the set of installed patterns equals
    the index, and removing one fails (L1b C03).
  - No hand edit. Not provable by a cheaper level than a reinstall: rerunning `bunx @tc96/parttens add` for the
    installed set over a clean checkout leaves `git diff` empty for those folders. Manual, once per layer that touches
    the design system, because it needs the remote registry and so cannot run in `bun run test` (which stays offline,
    AC-51).

## Open questions

- [GAP: whether `packages/ui/src` (the registry's base components) and `packages/utils/src` are registry output too,
  and so fall under this ADR, or are hand-written. The input names only patterns, elements and helpers. — decides:
  frontend-developer, from what the CLI writes in L1b]
- [GAP: whether the parttens CLI can reinstall non-interactively and overwrite, so the no-hand-edit check can run as a
  script instead of by hand. — decides: frontend-developer in L1b]
- [GAP: L1b's "Free to decide" allows "any local patch the registry needs to typecheck", which rule 1 forbids as a file
  edit. The layer file should say "a scoped config exception". — decides: spec-writer]
