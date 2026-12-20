# Quality score

Status: draft · Applies to: ...

<!-- How healthy each area is: a grade per area and dimension, and the gap that keeps it from the next grade. An area with no row has not been graded. -->

## The scale

<!-- The letters and what each one means in this project. -->

| Grade | Meaning |
|---|---|
| A | ... |
| B | ... |
| C | ... |
| D | ... |
| — | the dimension does not apply to this area |

## Dimensions

<!-- "Evidence": what this project looks at to give the grade, and where it comes from. -->

| Dimension | Evidence | Source |
|---|---|---|
| Tests | ... | [TESTING.md](TESTING.md) |
| Boundaries | ... | [Feature Architecture § 13](foundations/feature-architecture.md#13-enforcement) |
| Code health | ... | ... |
| Security | ... | [SECURITY.md](SECURITY.md) |
| Reliability | ... | [RELIABILITY.md](RELIABILITY.md) |
| Performance | ... | [foundations/performance.md](foundations/performance.md) |
| Accessibility | ... | [foundations/accessibility.md](foundations/accessibility.md) |
| Documentation | ... | [README.md](README.md) |
| Delivery | ... | [OPERATIONS.md](OPERATIONS.md) |

## Registries

### Targets

| Dimension | Target | Decided in |
|---|---|---|

### Scoreboard

<!-- One row per area (single app) or per capability and layer (monorepo). A cell is a grade from "The scale". -->

| Area | Tests | Boundaries | Code health | Security | Reliability | Performance | Accessibility | Documentation | Updated |
|---|---|---|---|---|---|---|---|---|---|

### Gaps

<!-- Every grade below A. "Tracked in": an issue or a plan. -->

| Area | Dimension | Grade | Gap: what would move it up | Owner | Tracked in |
|---|---|---|---|---|---|

### Delivery

| App or service | Period | Lead time | Deployment frequency | Recovery time | Change fail rate | Rework rate |
|---|---|---|---|---|---|---|

### History

<!-- One row per grade given or changed, newest first. -->

| Date | Area | Dimension | From | To | Why, and the evidence |
|---|---|---|---|---|---|
