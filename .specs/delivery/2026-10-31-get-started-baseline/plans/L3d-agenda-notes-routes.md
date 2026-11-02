---
layer: L3d
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3b, L2f]
status: Approved
---

**Goal.** The admin lists, creates, reads, changes and cancels agenda entries, and lists, creates, reads and changes
notes over HTTP, with every active member reading and only the organizer or author changing.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `workspace` macro — `plans/L3b-workspace-routes.md#provides`
- agenda and notes repositories — `plans/L2f-agenda-notes-repository.md#provides`
- contracts — `plans/L1e-agenda-notes-model.md#provides`

### Provides

All under `{ workspace: true }`:
- `GET /agenda?<listAgendaQuery>` → 200 `{ items: AgendaResponse[] }`
- `POST /agenda` → 201 | 422; `GET /agenda/:id` → 200 (cancelled included) | 404
- `PATCH /agenda/:id` → 200 | 403 `forbidden` | 404 | 422 (`invalid-interval`); `POST /agenda/:id/cancel` → 200 | 403 | 404
- `GET /notes?<listNotesQuery>` → 200 `{ items: NoteResponse[] } (no `total`: notes page by `limit`/`offset` until a short page; owner, 2026-11-01, L3d gap)`; `POST /notes` → 201 | 422
- `GET /notes/:id` → 200 | 404; `PATCH /notes/:id` → 200 | 403 `forbidden` | 404 | 422
- `DELETE /notes/:id` comes in L3h.

### Must hold

- A cancelled entry answers 200 with `cancelledAt`, never 404 — AC-30
- No route deletes an agenda entry — AC-30, ADR-0002 rule 6
- Every active member reads; a change by anyone but the organizer or author answers 403 — AC-60
- An other-workspace id answers 404 like a missing one — AC-13

### Free to decide

Default list window, OpenAPI summaries.

### Checks

- **C98** (AC-30) cancel → 200 with `cancelledAt`; GET after → 200 with the same instant; a repeat cancel → 200, instant unchanged · `integration`
- **C99** (AC-31) POST a note with heading, bold and list; GET returns the body deep-equal; PATCH then GET keeps the new body · `integration`
- **C100** (AC-13, AC-14) B's entry and note ids → 404; A's lists hold none of B's · `integration`
- **C188** (AC-60) another active member: GET entry and note → 200, both in their lists; PATCH entry, cancel entry, PATCH note → 403 problem, GET unchanged · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/modules/{agenda,notes}`, `apps/api/test`
- **Size:** about 230 lines; backend http family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
