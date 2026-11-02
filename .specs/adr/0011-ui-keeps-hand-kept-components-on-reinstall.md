# 0011. `@tc96/ui` holds registry output and a listed set of hand-kept components that a reinstall never deletes

- **Status:** Accepted
- **Date:** 2026-11-02
- **Origin:** owner decisions of 2026-11-01 and 2026-11-02; delivery layer `.specs/delivery/2026-10-31-get-started-baseline/plans/L6.4-design-system-reconciliation.md`. Settles the ADR-0007 open question on whether `packages/ui/src` is registry output (Q22 in the delivery's numbering).
- **Supersedes:** none

## Context

ADR-0007 treats what `bunx @tc96/parttens add` writes into `packages/{patterns,elements,helpers}/src` as generated code. It leaves `packages/ui/src` open: its base components may be registry output too, or hand-written. In `@tc96/ui`, `globals.css` is written by the registry (`components.json:8`), yet it carries 156 hand-added theme lines that a reinstall would drop. Seventeen components came from an earlier registry install that the current one may no longer reproduce. The lint exception at `vite.config.ts:177-185` switches off three rules for every file under `packages/ui/src/**`, hand-written files included.

## Decision

We will treat `@tc96/ui` as two kinds of code. The first is the registry's output, which `registry:reinstall` writes; a component the registry still ships is reinstalled from it, never kept by hand. The second is a listed set of hand-kept files: the components the registry no longer ships. Each listed file names its origin, and a reinstall never deletes a hand-kept file. The 156 hand-added theme lines move to a non-generated stylesheet, which `@tc96/ui/styles.css` delivers beside the generated `globals.css`.

**Axis that decided it:** distribution. What the registry ships and reinstalls is separated from what the template keeps, so a reinstall's diff is the registry's real change.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Delete, on reinstall, every component the registry no longer ships | Owner decision of 2026-11-02: components the registry no longer ships are kept and listed, never deleted. |
| Hand-add the theme lines to the registry's `globals.css` | A reinstall drops them, and ADR-0007 §1 forbids hand edits to registry output. |
| One lint exception over all of `packages/ui/src/**` | It switches off three rules for hand-written files too. The exception is scoped to the files that need it (owner, 2026-11-01). |

## Consequences

- **Gains:** a reinstall's diff shows only the registry's changes; the files the template keeps are named in one list; a new hand-written file under `packages/ui/src` gets the full lint rule set without a config change.
- **Costs:**
  - A hand-kept file that diverges from the registry is reconciled by no reinstall; the list must be kept up to date by hand (proposed).
  - Two rule sets govern one folder: registry output is excluded from formatting and layer size, hand-kept files are not. A reader finds a file's rules on the list (proposed).
  - Until the chat and composer difference report is resolved, the registry's `chats-panel` and `rich-text-editor` and the hand-kept `chat/*` and `composer.tsx` coexist (proposed).
  - Test cost: static (the lint plant, the file list, the stylesheet check) and two manual runs against the remote registry (the reinstall and the comparison report). The manual runs cannot run in `bun run test`.
- **Verifiable invariants:**
  - `@tc96/ui/styles.css` resolves to a stylesheet that carries the light and dark custom properties and the `data-font-size` `small` and `large` and `data-underline-links` rules, and generated `globals.css` alone carries none of the moved lines: static (C228, `plans/L6.4-design-system-reconciliation.md`).
  - A planted floating promise and an unused variable in a new file under `packages/ui/src` fail `bun run lint`, and the same plant in a file the exception names passes: static (I85, L6.4).
  - A reinstall over a clean checkout, then a reinstall of the kept components the registry ships, leaves `git diff` empty for those files and for `globals.css`: manual, against the remote registry (I86, L6.4). The same run also checks that every listed file is still present (proposed).
  - Every file under `packages/ui/src` is registry output, on the hand-kept list, or the `index.ts` and theme stylesheet, and the seventeen kept components still exist and export the names they exported: static (I87, L6.4).
  - A report lists each file of `packages/ui/src/chat/*` and `composer.tsx` as the same as, different from, or absent from the registry's `chats-panel` and `rich-text-editor`: manual (I88, L6.4).

## Open questions

- ADR-0007 §1–§3 apply to the registry-output part of `@tc96/ui`; hand-kept components are exempt from §1 (they may be edited by hand) but follow the repo's lint and format (owner, 2026-11-02)
- [GAP: whether `packages/utils/src` is registry output — decides: frontend-developer, in L6.4, from what the CLI writes]

## Note

Written from the owner's decisions of 2026-11-01 and 2026-11-02 as part of a five-decision set (0009 to 0013); the request named one file, but each decision is its own ADR (`DOC-ADR-01`).
