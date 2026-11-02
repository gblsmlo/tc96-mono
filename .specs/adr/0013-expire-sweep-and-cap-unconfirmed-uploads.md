# 0013. Unconfirmed uploads expire sooner, are capped per member and are swept, and the quota counts the stored size after an overwrite

- **Status:** Accepted
- **Date:** 2026-11-02
- **Origin:** owner decisions of 2026-11-02; delivery layer `.specs/delivery/2026-10-31-get-started-baseline/plans/L6.1-api-hardening.md` (G3 of L2h). Settles ADR-0003's open questions Q14 (how reserved, never-confirmed objects are removed) and Q19 (an overwrite after confirm through a still-valid upload URL).
- **Supersedes:** none

## Context

ADR-0003 lets a member reserve a file: the api writes a `pending` document and returns a presigned PUT, the browser uploads, and confirm marks the document `available`. Two gaps follow. First, a reservation that is never confirmed is removed by nothing: there is no sweep, no cap and no bound after its URL expires (G3 of L2h; ADR-0003 Q14). Second, a presigned PUT cannot bind the size, and a client holding a still-valid URL can overwrite the object after confirm, so the stored size can differ from the one the quota counted (ADR-0003 Q19). The storage client's default URL expiry is 300 s (`DEFAULT_EXPIRES_IN`, `plans/L2g-storage-client.md`). This ADR builds on ADR-0003's Decision: object before row, and storage optional.

## Decision

We will take four measures on unconfirmed uploads:

1. The upload URL expires sooner than the storage client's 300 s default. The value is one named constant in `@tc96/documents`, pinned by a test.
2. A member's open (`pending`) reservations per workspace are capped. A file reserve past the cap answers `409` `upload-limit` before any row is written or any URL is signed.
3. While storage is configured, the api sweeps the `pending` documents past their settle time — the upload URL's expiry plus a PUT grace at least as long as the longest PUT the api allows (amended 2026-11-02, owner, after L6.1 G3 round 1) — removing each stored object first and then its row, with no activity event. A failed object delete keeps the row for the next run.
4. Once the settle time has passed, the size the quota counts equals the stored object's size; objects under a workspace prefix with no row are deleted (amended 2026-11-02, owner, after L6.1 G3 round 1).

**Axis that decided it:** operating cost. The bytes at rest and the quota must match, and the number of unconfirmed uploads must stay bounded.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Remove unconfirmed objects with an R2 lifecycle rule on age (the other option ADR-0003 Q14 names) | a lifecycle rule sees only objects, not the `pending` rows, so it cannot keep rows and objects consistent, needs bucket console setup a fresh fork lacks, and cannot be tested locally (owner, 2026-11-02) |
| A shorter upload expiry alone, with no later read of the stored size | The quota reads the size once, at confirm. An overwrite inside the URL's life changes the stored bytes after that read, so only a read after expiry brings the counted size back to the stored one (rule 4). |

## Consequences

- **Gains:** abandoned uploads stop accumulating bytes and rows; a member cannot hold unbounded open reservations; once a URL has expired, the quota matches the bytes at rest.
- **Costs:**
  - A slow upload that runs past the shorter expiry fails, and the member reserves again (proposed).
  - The cap blocks a member at its full count of open reservations until one is confirmed or swept (proposed). The cap's value is an open question.
  - Until a URL expires, the counted size can differ from the stored bytes; the bound holds only after expiry (proposed).
  - The sweep runs inside the api process, so its schedule and its failures are the api's to operate. Each run makes one HEAD per expired reservation, and the post-expiry bound reads each document again (proposed).
  - A bucket that keeps failing object deletes leaves rows for the next run until it heals (proposed).
  - Test cost: integration with a fake `StorageClient` and a fixed clock (three checks), and one unit check on the expiry constant. No E2E.
- **Verifiable invariants:**
  - With the cap at N, N `pending` reservations for one member give `409` `upload-limit` with no row and no URL signed; N − 1 gives `201`; after one is confirmed, `201` again; another member of the same workspace is unaffected, and a link is never capped: integration (C220, `plans/L6.1-api-hardening.md`).
  - Sweep: a `pending` file whose URL expired 1 ms ago is removed, its delete recorded on `org/<A>/<id>` before the row is gone, with no activity event; one whose URL expires in 1 ms is kept, as are `available` files and links; a delete that throws keeps the row and counts it as `failed`; a confirm of a swept document answers `404`: integration with a fixed clock (C221, L6.1).
  - After an expired URL's bound has run, the row's size is the stored one; the next reserve past the quota answers `409` `quota-exceeded`; before expiry a reserve within the counted quota still answers `201`: integration (C222, L6.1).
  - The upload URL carries the documents' upload expiry, below 300 s: unit. The fake records the `expiresIn` passed, and a real client signing with fake credentials shows the same value in `X-Amz-Expires` (I66, L6.1).
  - Every key the sweep deletes starts with `org/<organizationId>/`: integration, read off the keys the fake records (C221, L6.1; ADR-0003 Decision).
  - The api starts the sweep only while storage is configured, and never with storage `null`: integration through the composition root (proposed check; L6.1 states the rule and names no check).

## Open questions

- [GAP: the upload expiry value, below 300 s — decides: backend-developer, within L6.1's free-to-decide list]
- [GAP: the cap's value, and whether expired reservations count toward it — decides: backend-developer, within L6.1's free-to-decide list]
- [GAP: the sweep's interval, its trigger in the composition root, and how many rows one run bounds — decides: backend-developer, within L6.1's free-to-decide list]
- The post-settle bound is met by a re-stat in the sweep and a reconcile of the `org/<id>/` prefix against the rows (L6.1 round 1). The real bound (owner, 2026-11-02, L6.1 G3 re-check): an overwrite inside the grace is counted at the settle time, up to about 1 h 2 min after reserve, or sooner if the reconcile reaches its key; abandoned reservations stay until their settle time; bytes over the quota stay stored after the correction, and the quota only refuses new reserves. The reconcile deletes only document keys in canonical form, older than the settle time by the bucket's `LastModified`, under a workspace this database has. One bucket per environment: the reconcile deletes any object under a workspace prefix that this database has no row for.
- A lifecycle rule lost because it sees only objects, not the `pending` rows, so it cannot keep rows and objects consistent; it needs bucket setup a fresh fork lacks and cannot be tested locally (owner, 2026-11-02)

## Note

Written from the owner's decisions of 2026-11-02 as part of a five-decision set (0009 to 0013); the request named one file, but each decision is its own ADR (`DOC-ADR-01`).
