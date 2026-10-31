---
layer: L3e
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L3b, L2h]
status: Approved
---

**Goal.** The admin reserves an upload, confirms it against the stored object, attaches links, lists a record's
documents and gets a download URL, with file routes answering 503 when storage is off.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-core:http-contract`,
`tc96-backend:bun-test-build`

**Consumes.**
- `ApiDeps.storage`, `createCaller` — `plans/L3a-api-conventions.md#provides`
- `workspace` macro — `plans/L3b-workspace-routes.md#provides`
- documents repository — `plans/L2h-documents-repository.md#provides`; `StorageClient` — `plans/L2g-storage-client.md#provides`

### Provides

All under `{ workspace: true }`:
- `POST /documents` body `documentBody`:
  file → 201 `ReservedDocumentResponse` | 404 target | 409 `quota-exceeded` | 422 | 503 `storage-unavailable`;
  link → 201 `DocumentResponse` | 404 target | 422 (storage not consulted)
- `POST /documents/:id/confirm` → 200 | 404 | 409 (`already-available`, `upload-missing`, `quota-exceeded`) | 503
- `GET /documents/:id/download` → 200 `DownloadResponse` | 404 | 503
- `GET /documents?<listDocumentsQuery>` → 200 `DocumentResponse[]` | 404
- `DELETE /documents/:id` comes in L3g.

### Must hold

- Every key signed, stat-ed or deleted starts with `org/<caller's organizationId>/` — ADR-0003 Decision
- With storage `null`, file reserve, confirm and download answer 503 problem and write nothing; links answer 201 — AC-34, AC-35
- Confirm answers 409 `upload-missing` without a stored object and 409 `quota-exceeded` when the stored bytes pass the
  workspace quota — ADR-0003 Decision (Q13), AC-33, AC-36
- The api accepts no file bytes: no route declares a file or multipart body — ADR-0003 Decision
- Read access follows the target — AC-32; only the uploader confirms — AC-37

### Free to decide

Upload URL expiry within the client's bounds, download file-name header.

### Checks

- **I25** (—) with a fake `StorageClient` recording keys, every key signed by reserve and download, stat-ed and deleted by confirm, starts with `org/<A's id>/` · `integration`
- **I26** (—) no route schema under `apps/api/src` declares a file or multipart body · `static`
- **C101** (AC-34) storage `null`: POST file → 503 `application/problem+json` and no row; download → 503 · `integration`
- **C102** (AC-35) storage `null`: POST link → 201 `available`; GET list shows it · `integration`
- **C103** (AC-36) a reserve over the workspace quota → 409; at exactly the quota → 201; a confirm whose stored size passes it → 409 `quota-exceeded`, row `pending`, the fake records the delete · `integration`
- **C104** (AC-37) another member's confirm → 404; the uploader's → 200, then again → 409 · `integration`
- **C105** (AC-32) after confirm, a member who reads the target gets 200 with a URL; one who cannot → 404 · `integration`
- **C106** (AC-13) B's document id → 404 on confirm and download; a target of B → 404 · `integration`
- **C189** (AC-33) confirm while the fake `stat` answers `null` → 409 `upload-missing` problem; the document stays `pending` and is not listed as available · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/modules/documents`, `apps/api/test`
- **Size:** about 270 lines; backend http family; G3 (signed URLs, file access)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
