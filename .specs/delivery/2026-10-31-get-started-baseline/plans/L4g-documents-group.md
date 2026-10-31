---
layer: L4g
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L4e, L4f, L3e]
status: Approved
---

**Goal.** On a task or agenda entry, a member uploads files, attaches links, sees which documents are available and
downloads them, with a clear message when files are off, over quota or never arrived.

**Skills.** `tc96-frontend:tanstack-query`, `tc96-frontend:react-developer`, `tc96-frontend:react-hook-form`,
`tc96-tailwind:tailwind-build`, `tc96-backend:bun-test-build`

**Consumes.**
- documents routes — `plans/L3e-documents-routes.md#provides`
- record-group slots — `plans/L4e-tasks-screens.md#provides`, `plans/L4f-agenda-notes-screens.md#provides`
- `createLinkInput` (table-free) — `plans/L1f-documents-activity-model.md#provides`

### Provides

- `features/documents`: a documents record group with a per-row action slot that L4j fills;
  `uploadDocumentFile(file: File, target: RecordRef, deps: { reserve; put; confirm }): Promise<DocumentResponse>`.
- Key factory rooted `['documents']`.

### Must hold

- Reserve → browser PUT to the signed URL → confirm; shown available only after confirm — AC-32, AC-33, ADR-0003 Decision
- 503 → "arquivos indisponíveis" in pt-BR, nothing shown as available; links still attach — AC-34, AC-35
- 409 `quota-exceeded` on reserve or confirm → pt-BR quota message; 409 `upload-missing` → pt-BR "envio não concluído" — AC-36, AC-33
- No file bytes pass through a server function — ADR-0003 Decision
- The link form validates with `createLinkInput` — ADR-0006 Decision

### Free to decide

Progress display, drag and drop, how a pending document is presented.

### Checks

- **C151** (AC-32) `uploadDocumentFile` calls reserve, then PUT with the file to `uploadUrl`, then confirm, in that order; the group then lists it as available with a download action · `unit`
- **C152** (AC-33) a PUT failure → confirm never called, an error message, and the document not listed as available · `unit`
- **C153** (AC-34) a 503 on reserve shows the pt-BR unavailable message and lists nothing new · `component`
- **C154** (AC-35) attaching `https://exemplo.com/doc` lists a link that opens in a new tab with `rel="noopener"` · `component`
- **C155** (AC-36) a 409 `quota-exceeded` on reserve, and one on confirm, each show the pt-BR quota message; nothing new is available · `component`
- **C210** (AC-33) a 409 `upload-missing` on confirm shows the pt-BR message and the document is not listed as available · `component`
- **I39** (—) `['documents', ...]` keys include the target; confirm and link creation invalidate that target's list and its activity · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/features/documents`, `apps/admin/test`
- **Size:** about 260 lines; frontend family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
