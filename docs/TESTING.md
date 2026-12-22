# Testing

Status: draft · Applies to: ...

<!-- How this project proves that its rules hold: where each level lives and how it runs, then the registries. What a level is and how a test is written live in foundations/testing.md and the stack guides, never here. -->

## Levels

<!-- "Here": what this project proves at that level. "Source": the doc that defines it, then the guide of the tool that runs it. -->

| Level | Here | Source |
|---|---|---|
| Static | ... | [foundations/testing.md § 1](foundations/testing.md#1-levels); [stack/lint-enforcement.md](stack/lint-enforcement.md) |
| Unit | ... | [foundations/testing.md § 1](foundations/testing.md#1-levels); [stack/typescript/bun.md](stack/typescript/bun.md), the skill `bun-test` |
| Integration | ... | [foundations/testing.md § 1](foundations/testing.md#1-levels); [stack/typescript/bun.md](stack/typescript/bun.md), the skill `bun-test` |
| Contract | ... | [foundations/schema-first.md § 10](foundations/schema-first.md#10-proofs) |
| Component | ... | [foundations/testing.md § 1](foundations/testing.md#1-levels); [STORYBOOK.md](STORYBOOK.md) |
| End-to-end | ... | [foundations/testing.md § 1](foundations/testing.md#1-levels), `TEST-01` |
| Accessibility | ... | [foundations/accessibility.md](foundations/accessibility.md) |
| Load | ... | [foundations/performance.md](foundations/performance.md), `PERF-07` |

## By unit

<!-- Monorepo: one row per unit of a capability's vertical (STRUCTURE.md). Single app: one row per kind of code (FRONTEND.md). -->

| Unit | Level | Proves | Replaced |
|---|---|---|---|

## Registries

### Where tests live and how they run

<!-- One row per level. Scoped local runs: `TEST-08`; with Bun, stack/test-scope.md. -->

| Level | Location | Naming | Scoped command | Expected time | Runs in |
|---|---|---|---|---|---|

### Journeys

<!-- The end-to-end tests that exist, and why each one is not a lower-level test. -->

| Journey | What no lower level proves | Test file |
|---|---|---|

### Doubles

| Replaces | Kind | Lives in | Kept honest by |
|---|---|---|---|

### Quarantine

| Test | Since | Owner | Fix or delete by |
|---|---|---|---|

### Accessibility evaluations

| Page or process | Level | Evaluated by | Date | Result |
|---|---|---|---|---|

## Decisions in force

| Decision | Doc |
|---|---|
| Test levels and rules | [foundations/testing.md](foundations/testing.md) |
| Scoped local runs, the full suite in CI | [foundations/testing.md, `TEST-08`](foundations/testing.md#2-rules-test-); with Bun, [stack/test-scope.md](stack/test-scope.md) |
