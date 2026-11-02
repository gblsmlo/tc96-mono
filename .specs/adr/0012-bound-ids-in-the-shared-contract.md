# 0012. Id bounds live once, in `@tc96/shared/contract/query`, and every contract takes its ids from it

- **Status:** Accepted
- **Date:** 2026-11-02
- **Origin:** owner decision of 2026-11-02; delivery layer `.specs/delivery/2026-10-31-get-started-baseline/plans/L6.1-api-hardening.md`; G3 of L3e
- **Supersedes:** none

## Context

The ids of the core contracts (path, query and body ids, and `recordRef`) had no upper bound. `packages/core/documents/src/contract/query.ts:41,46`, and every other core contract id, let an id above 2 147 483 647 reach Postgres, which answered 500 (G3 of L3e). The ids are Postgres int4 keys. ADR-0006 makes each core package's `contract/query.ts` its table-free runtime surface, so the bound has to hold in every one of them, and the admin's forms need the same bound in the browser.

## Decision

We will hold the id bound once, in a new table-free export of `@tc96/shared`, `@tc96/shared/contract/query`. It holds `MAX_ID = 2147483647`, `idSchema` for ids in a JSON body (an integer from 1 to `MAX_ID`), and `idParam` for ids in a path or query string (the same bounds, coerced from a string). The export is part of ADR-0006's contract surface. Every core contract builds its id fields on these, and no contract sets its own id bound. An id above `MAX_ID` answers 422 with `errors[].path` naming the field, on every door, never 500.

**Axis that decided it:** contract. Every door's id answers the same way, and the browser and the api share the one definition.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| A bound per route or per contract | The defect was the same missing bound repeated across every core contract (G3 of L3e). The owner chose one bound in the shared contracts, and never per route (2026-11-02). |

## Consequences

- **Gains:** the bound changes in one place; a new contract that takes its ids from the export gets the bound without writing it; the admin's forms reject the same ids the api rejects, because they import the same schema (ADR-0006).
- **Costs:**
  - `@tc96/shared` becomes a dependency of every core package that has an id, and each of their `package.json` files gains it.
  - An id above `MAX_ID` answers 422 where it answered 500 before. No existing 404 changes: `2147483647` still answers 404 as an unknown id does.
  - A table that outgrows int4 needs a new bound, and the change then touches this export and every contract that takes ids from it (proposed).
  - Test cost: unit parity over every contract (one set of rows in `packages/core/shared/test/contracts.test.ts`) and integration over the doors. No E2E.
- **Verifiable invariants:**
  - Every id field of every core contract, table-free and table-bound, refuses `2147483648`, `0` and `1.5` and accepts `1` and `2147483647`: unit, rows in `packages/core/shared/test/contracts.test.ts` (I71, `plans/L6.1-api-hardening.md`).
  - `2147483648` as a path id (`GET /tasks/:id`, `GET /documents/:id/download`, `DELETE /notes/:id`), as a query id (`GET /documents?recordId=`, `GET /tasks?tag=`) and as a body id (`target.id` on `POST /documents`, `assigneeUserId` on a task) answers 422 with `errors[].path` naming the field, never 500; `2147483647` in the same places answers 404 as an unknown id does: integration through `app.handle` (I70, L6.1).
  - No core contract sets its own bound on an id field: static, a search of `packages/core/*/src/contract` for id fields that do not build on `@tc96/shared/contract/query` (proposed check; L6.1 names no check).

## Open questions

- A table that outgrows int4 gets a new named bound in this same export, so every contract still takes its ids from one place (owner, 2026-11-02)

## Note

Written from the owner's decision of 2026-11-02 as part of a five-decision set (0009 to 0013); the request named one file, but each decision is its own ADR (`DOC-ADR-01`).
