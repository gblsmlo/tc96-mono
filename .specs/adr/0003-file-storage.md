# 0003. Files go to Cloudflare R2 by a presigned browser PUT, under workspace-scoped keys, through an optional env-free storage client

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** triage `.specs/triage/2026-10-31-lemind-baseline.md`, slice S14 (S6 builds on it); PRD CAP-9, CAP-17
- **Supersedes:** none

## Context

CAP-9 lets a member attach files and links to tasks and agenda entries within a 5 GiB quota, with links working when file storage is off (AC-32 to AC-37). CAP-17 requires a fresh fork to run, seed and pass `bun run check` without a storage account (AC-50, AC-51), and to have uploads work once the R2 variables are set (AC-54). The fork lemind-mono already built this, recorded only as a line in its `AGENTS.md`: `createStorageClient` over `Bun.S3Client` on the R2 endpoint, taking a `StorageConfig` and reading no env, presigning locally, keys `usr/<userId>/...`, expiry 300 s by default and 3600 s at most, and `createOptionalStorageClient` returning null without the variables (lemind-mono/packages/infra/storage/src/index.ts:1-36,54-60,113-119). The template's tenancy is per workspace (ADR-0001, being written in parallel: Better Auth organization, `organization_id` on domain tables), and a document's read access follows its target record, not its uploader. The template's rules hold: an infra package reads no env on import, the composition root passes its config, and `packages/infra` never imports `packages/core` (`AGENTS.md`).

## Decision

We will store files in a private Cloudflare R2 bucket (the owner's decision) through a new infra package `@tc96/storage` built on `Bun.S3Client`, which takes a `StorageConfig` argument and reads no env; the browser uploads the bytes straight to R2 with a presigned PUT in three steps (the api reserves a `pending` document and returns the URL, the browser PUTs, the api confirms), and downloads with a presigned GET; object keys are `org/<organizationId>/<documentId>`, so the prefix is the workspace, not the user, and the file name the user chose never enters the key; presigned URLs expire after 300 s by default and 3600 s at most; the api's composition root builds the client with `createOptionalStorageClient`, which returns `null` when any variable is missing, so the api boots, file routes answer `503` and links keep working; the bucket's CORS allows `PUT` from the admin origin only.

We will make confirm stat the stored object before it marks a document `available` (Q13). Confirm reads the key's
metadata with one HEAD (`S3File.stat()`, exposed by `@tc96/storage` as `stat(key)`, which answers `{ size }` or `null`
when the object is missing). With no object, confirm answers `409` `upload-missing` and the document stays `pending`.
With an object, confirm writes the stored size over the declared one, then checks the 5 GiB quota against the stored
size. If the stored bytes exceed the quota, confirm deletes the object, leaves the document `pending` and answers `409`
`quota-exceeded`. So the quota counts stored bytes, not declared ones. The declared size is still checked at reserve,
to refuse early.

We will remove a document (AC-63, Q17) by deleting its stored object first and committing the row's removal only
after that succeeds. `removeDocument` reads and authorizes the row (only the uploader; another reader gets `403`, a
non-reader `404`), then for a file calls `deleteObject(key)` on `org/<organizationId>/<documentId>`, and only then, in
one short transaction, writes the `document_removed` event on the target's trail and deletes the document's `records`
row (ADR-0002 rule 2). No transaction or row lock is held across the call to R2: S3 delete is idempotent (a missing
key answers success), so two concurrent removals both succeed on the object and one finds the row. Failure semantics:
- storage `null` and a file document → `503` `storage-unavailable`, the document unchanged; a link has no object and
  is removed normally (`204`);
- the object delete fails → `502` `storage-failed`, nothing committed, the document still listed and downloadable;
  the member retries;
- the object is gone and the commit then fails → `500`; the document stays listed with no object behind it, and a
  retry of the same `DELETE` completes it;
- a `pending` file (reserved, never confirmed) is removed the same way.
So a `204` means the bytes are gone, and presigned GET URLs issued before the removal stop working at once instead of
at their expiry.

This delivery deletes no task and no agenda entry (ADR-0002 rule 6), so no cascade reaches a document row and no
stored object is orphaned by one. The sweep of stored files for a cascading delete comes with the first delivery that
adds a delete of a record that can carry documents.

**Axis that decided it:** boundary. The bytes stay out of the api, the env stays out of the infra package, and the object key carries the same tenancy boundary as the rows (ADR-0001). Operating cost confirmed the optional client: a fork without an R2 account must boot and pass its check (AC-50, AC-51).

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Keep the fork's `usr/<userId>/` prefix | The authorization unit is the workspace: a document is read by whoever can read its record (AC-32), and members are archived, not deleted. A user prefix ties the object to its uploader, splits one workspace's files across many prefixes, and keeps a user's files under one prefix across workspaces once one account can belong to several. The uploader is a column of the `documents` row, not a path segment. A workspace prefix makes "all files of this workspace" one prefix operation (export, deletion, quota audit) and lets a guard reject any key outside the caller's workspace. |
| `org/<organizationId>/usr/<userId>/...` (both) | Adds the uploader to the path with no reader that needs it; renaming or reassigning a document would still not move its object. |
| Upload through the api (multipart body streamed to R2) | Puts every byte through the api process: memory, request timeouts and body limits become the api's, and the 5 GiB quota load lands on one service. Presigning is local, with no network call, so the reserve step costs one row. |
| A required storage client that throws at boot without the variables | Breaks AC-34, AC-35, AC-50 and AC-51: a fork without an R2 account could not boot the api nor run the check. |
| Q17: remove the row first, then delete the object after commit | A failed object delete leaves bytes nobody references and no row to retry from, so it needs a sweep this delivery does not have; the member is told the file is removed while it is still stored, and URLs already signed keep working until expiry. |
| Q17: one transaction that locks the row, deletes the object and commits | Holds a pooled connection and a row lock across a network call to R2, and still cannot undo the object delete if the commit fails, so it buys no atomicity. |
| `@aws-sdk/client-s3` instead of `Bun.S3Client` | A large dependency for what the runtime already ships; R2 speaks the S3 API, and `Bun.S3Client` presigns locally. |
| The infra package reads `CLOUDFLARE_*` from the env itself | Violates the template's rule that an infra package reads no env on import, and makes its tests depend on a developer's `.env`. |

## Consequences

- **Gains:** the api never handles file bytes; storage is opt-in per deployment, so the baseline runs without an account; the key mirrors the tenancy boundary, so a cross-workspace key is rejectable by string check before any signing; the package is unit-testable with fake config and a fake S3 factory, with no network.
- **Costs:**
  - one more infra package and four optional env variables in the api (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET`), plus `StorageClient | null` in `ApiDeps`, so every file route branches on null;
  - three round trips per upload (reserve, PUT, confirm) and a `pending` state the domain must model (AC-33);
  - the bucket's CORS is operational state outside the code: a wrong origin fails only in the browser, not in any unit test;
  - (proposed) objects reserved and never confirmed stay in the bucket until something removes them;
  - the presigned PUT cannot bind the size: in the installed `bun-types` 1.4.4 (`node_modules/bun-types/s3.d.ts`), `S3FilePresignOptions` offers `expiresIn`, `method`, `type`, `contentDisposition` and the other `S3Options`, with no content-length field. Confirm therefore pays one HEAD to R2 per upload, and a new problem type (`upload-missing`) enters the api's 409 vocabulary;
  - (proposed) a client holding a still-valid PUT URL can overwrite the object after confirm, until the URL expires (300 s by default), and the stored size would then differ from the counted one;
  - departs from the fork's `usr/` keys: code copied from lemind-mono changes its key builder and guard (the template has no stored objects, so there is no data migration);
  - removal costs one R2 round trip before the commit, `502` `storage-failed` enters the api's vocabulary, and the window between the object delete and a failed commit shows a listed document whose download leads to a missing object until the member retries (proposed: rare, since the commit is one short transaction);
  - test cost: the invariants below are static, unit and integration (`app.handle`, no server, no network); only the CORS check needs a live bucket.
- **Verifiable invariants:**
  - `@tc96/storage` reads no env and imports neither `@tc96/env` nor `packages/core`: static, a search of `packages/infra/storage/src` for `process.env`, `Bun.env`, `import.meta.env`, `@tc96/env` and `@tc96/` core packages returns nothing (or Biome `noRestrictedImports` on the package).
  - `createOptionalStorageClient` returns `null` for `{}` and for a config missing any one of the four values, and returns a client for a full one: unit.
  - The key builder returns `org/<organizationId>/<documentId>` and throws `StorageKeyError` for an empty, `..` or `a/b` segment before any signing; put, delete and both presign calls reject a key that does not start with `org/`: unit.
  - Presigned URLs carry an expiry of 300 s when none or a non-positive one is given, and of 3600 s when more is asked: unit, reading `X-Amz-Expires` from the URL `Bun.S3Client` signs locally with fake credentials.
  - The api's file routes never sign a key outside the caller's workspace: integration through `app.handle` with a fake `StorageClient` that records keys; every recorded key starts with `org/<active organization id>/`.
  - With storage `null`, the api boots, `POST /documents` for a file and `GET /documents/:id/download` answer `503` as `application/problem+json`, and `POST /documents` for a link answers `201`: integration through `app.handle` (AC-34, AC-35).
  - `@tc96/storage`'s `stat(key)` answers `{ size }` for an existing key and `null` for a missing one, and rejects a key outside `org/`: unit, on the fake S3 factory.
  - Confirm marks `available` only after a stat: integration through `app.handle` with a fake `StorageClient`. A missing object answers `409` `upload-missing` and the row stays `pending`. A stored size different from the declared one is the size written to the row. A stored size that takes the quota (per user or per workspace, Q5) past 5 GiB deletes the key, answers `409` `quota-exceeded` and leaves the row `pending`.
  - Removal deletes the object before the row: integration through `app.handle` with a fake `StorageClient` whose `deleteObject` asserts the document row still exists when called, and records the key (`org/<A>/<id>`); afterwards the row is gone and download answers `404`.
  - A failing object delete commits nothing: integration, the fake's `deleteObject` throws → `502` `storage-failed`, the document is still listed and downloadable and no `document_removed` event exists.
  - With storage `null`, `DELETE /documents/:id` answers `503` for a file with the document kept, and `204` for a link: integration through `app.handle` (AC-63, AC-34).
  - `stat` against a real R2 object returns its byte size: manual, once per environment at setup, with the CORS check, since no cheaper level reaches R2.
  - The api accepts no file bytes: static, no route schema in `apps/api/src` declares a file or multipart body.
  - A fresh fork with no `CLOUDFLARE_*` variables passes `bun run check`: the CI job runs the check with those variables unset (AC-51); no test reaches the network, because the storage tests use a fake S3 factory and the api tests a fake `StorageClient`.
  - The bucket answers a CORS preflight for `PUT` from the admin origin and refuses one from another origin: manual, `curl -i -X OPTIONS` on a presigned URL with `Origin` and `Access-Control-Request-Method: PUT`, once per environment at setup; no cheaper level reaches the bucket's configuration.

## Migration

1. `packages/infra/storage`: config type, key builder and guard on `org/`, expiry clamp, client with `stat`, optional client, with unit tests on a fake S3 factory.
2. The api's env schema gains the four optional variables; the composition root calls `createOptionalStorageClient` and passes the result into `ApiDeps`.
3. The documents domain and its routes (slice S6): reserve, confirm with stat, download, `503` on `null`.
4. The admin's upload: reserve, PUT, confirm, with injected dependencies.
5. The bucket's CORS rule, the `.env.example` lines and the README setup for R2 (AC-54).

## Open questions

- [GAP: the reason the owner chose Cloudflare R2 over other S3-compatible providers is not in the input — decides: owner]
- [GAP: the key prefix moves from the fork's `usr/<userId>/` to `org/<organizationId>/`; this is software-architect's call, and stands only if ADR-0001 lands with workspace as the tenancy unit and `organization_id` on `documents` — decides: owner, when accepting this ADR together with ADR-0001]
- [GAP: what `S3File.stat()` throws for a missing key (its error code or shape), which `stat(key)` maps to `null`; the types do not say — decides: backend-developer in L2g, confirmed against R2 in L6]
- [GAP: whether an overwrite after confirm (a still-valid PUT URL) needs a bound — a shorter upload expiry, or a re-stat when the quota is computed — decides: devops-security in the L6 security review]
- [GAP: `upload-missing` is a new 409 kind, and `storage-failed` a new 502 kind; the plan's vocabulary of client statuses must list both — decides: spec-writer]
- [GAP: how reserved, never-confirmed objects are removed (an R2 lifecycle rule on age, or a sweep over `pending` rows) — decides: devops-security with spec-writer]
- [GAP: where the bucket's CORS rule lives and how it is applied (a committed JSON applied by wrangler, or a README step) — decides: devops-security]
- [GAP: whether the quota counts per workspace or per user (AC-36) — decides: spec-writer reports the fork's unit, product-manager confirms; the key prefix does not decide it]
