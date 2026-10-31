---
layer: L1b
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L1a]
status: Approved
---

**Goal.** The admin and the web build screens from five design-system packages holding every tc96 parttens pattern
as generated code, and an import up the layers fails lint.

**Skills.** `tc96-tailwind:tailwind-setup`, `tc96-tailwind:tailwind-build`, `tc96-backend:bun-workspace`,
`tc96-frontend:react-structure`

**Consumes.**
- lint block and catalog — `plans/L1a-test-harness.md#provides`

### Provides

- Packages, each consumed through `exports`, no `paths` aliases:
  - `@tc96/utils` — `cn(...classes): string`
  - `@tc96/ui` — the registry's base components (base-ui, cva, lucide, motion) and the token stylesheet
    (light and dark themes; hooks for `data-font-size` `small`/`large` and `data-underline-links`)
  - `@tc96/elements` — registry elements
  - `@tc96/helpers` — React-free helpers (initials and the like)
  - `@tc96/patterns` — **every** pattern of the registry, among them checklist, collection-views, editable,
    properties, records, rich-text-editor, settings rows, shared, state-surface (`StateSurface` and `StateGuard`, kinds `empty`,
    `no-result`, `error`, `permission`, `not-found`, as the registry ships them; owner, 2026-10-31)
- Root `components.json` pointing at the parttens registry, and a root `tsconfig.json` used only by its CLI.
- Lint layer rules: `patterns → elements → ui → utils` only downward; `helpers` imports no React.
- Admin and web stylesheets source the patterns and elements (Tailwind `@source`).

### Must hold

- Every pattern of the registry is installed, and an upward import fails `bun run lint` — AC-53, ADR-0007 §4, §5
- Registry output is never hand-edited; a needed fix is a lint or typecheck exception scoped to that file — ADR-0007 §1
- Registry output is excluded from formatting and from this layer's size — ADR-0007 §2, §3
- The pattern's npm dependencies live in the package that uses them; the root keeps no `dependencies` — AC-53
- Nothing client-specific enters with the registry output — AC-52

### Free to decide

Token values, the order patterns are added, and a scoped config exception (lint or typecheck, in `vite.config.ts` or
the package's `tsconfig.json`) for a registry file that fails a check. Whether `packages/ui/src` and
`packages/utils/src` are registry output (gap Q22) and whether the reinstall runs as a script (gap Q23) are settled
here from what the CLI does.

### Checks

- **C03** (AC-53) the set of installed patterns equals the registry's published index; removing one fails · `static`
- **C04** (AC-53) four planted imports fail `bun run lint`: `utils → ui`, `ui → elements`, `elements → patterns`,
  `helpers → react`; `patterns → utils` passes · `static`
- **I44** (—) `fmt.ignorePatterns` lists `packages/{patterns,elements,helpers}/src/**`, and `vp check` passes on an
  unformatted generated file · `static`
- **I45** (—) rerunning `bunx @tc96/parttens add` for the installed set over a clean checkout leaves `git diff` empty
  for the generated folders · `manual`

### Surface, size, done

- **Surface:** `packages/{ui,utils,elements,helpers,patterns}/`, `components.json`, root `tsconfig.json`,
  `vite.config.ts`, `apps/{admin,web}/src/styles`; widened by the owner on 2026-10-31: root `test/vocabulary.test.ts`, so
  the AC-52 scan skips the registry output (`packages/{patterns,elements,helpers}/src/**`, `packages/ui/src/**`),
  which ADR-0007 makes generated and never hand-edited
- **Size:** about 250 hand-written lines; registry output is generated and not counted (ADR-0007 §3); frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
