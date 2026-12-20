---
title: Performance
kind: foundation
version: 1.0.0
description: "What performance is measured by (Core Web Vitals for pages, latency percentiles for services), budgets, where they are measured, and the PERF-* rules."
origin: tc96-claude
local-changes: []
defines: PERF
---
# Performance

A project's budgets and their current values: `OPERATIONS.md`,
"Performance budgets". Its grade: `QUALITY_SCORE.md`.

## 1. What is measured

| Surface | Indicator | Good, at the 75th percentile of real visits |
|---|---|---|
| Page | [Largest Contentful Paint](https://web.dev/articles/lcp) | ≤ 2.5 s |
| Page | [Interaction to Next Paint](https://web.dev/articles/inp) | ≤ 200 ms |
| Page | [Cumulative Layout Shift](https://web.dev/articles/cls) | ≤ 0.1 |
| Service | latency of each endpoint or job | the objective in `RELIABILITY.md`, at p95 and p99 |
| Client bundle | bytes of JavaScript per route, compressed | the budget in `OPERATIONS.md` |

## 2. Rules (`PERF-*`)

- **`PERF-01` Measure before changing.** A performance change names the
  indicator, its value before and after, and where it was measured.
- **`PERF-02` Field data decides; lab data explains.** Targets are set on real
  visits (p75); a lab run finds the cause.
- **`PERF-03` Every budget is checked in CI** and a change that breaks it says
  why in its pull request, or is fixed.
- **`PERF-04` Percentiles, not averages.** A service reports p50, p95 and p99.
- **`PERF-05` One request per screen's first paint where possible.** Data a
  screen needs is loaded by its route, not by a cascade of components.
- **`PERF-06` Unbounded is a bug.** Every list the server returns is paged;
  every query has an index for its filter; every cache has a size and an
  expiry.
- **`PERF-07` Load tests run against targets**, on a schedule and before a
  change in expected traffic, and their result is recorded.
