# 0010. Better Auth's own `/api/auth/*` answers keep their shapes, a recorded exception to the problem convention

- **Status:** Accepted
- **Date:** 2026-11-02
- **Origin:** owner decision of 2026-11-02; delivery layer `.specs/delivery/2026-10-31-get-started-baseline/plans/L6.1-api-hardening.md` (closes the L3b G3 question)
- **Supersedes:** none

## Context

The api answers every error as an RFC 9457 problem body `{ type, title, status, detail?, errors? }` (ADR-0005, Context; `apps/api/src/utils/problem/index.ts`), and the admin maps a problem's `status` to pt-BR copy (ADR-0005 §6). Better Auth serves `/api/auth/*` with its own answers: a plain-text 404 for the disabled organization paths, and `{ message, code }` for its own 400 and 403 answers. The L3b review asked whether these should be wrapped in problem bodies. The web calls Better Auth directly (ADR-0004), and the admin relays the same paths through its proxy, so both consume these answers as Better Auth sends them.

## Decision

We will leave Better Auth's answers on `/api/auth/*` as Better Auth sends them: a disabled organization path answers a plain-text 404, and Better Auth's 400 and 403 keep the `{ message, code }` shape. Every other error the api answers stays a problem body. This is a recorded exception to the problem+json convention that ADR-0005 §6 depends on. The api README's error section and the comment in `apps/api/src/utils/problem/index.ts` name the exception and its two shapes.

**Axis that decided it:** contract. The exception covers one path prefix whose answers belong to Better Auth, so the rule stays checkable.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Wrap Better Auth's answers in problem bodies (the L3b question) | wrapping means intercepting Better Auth's handler responses, which couples the api to its internals and breaks on upgrades, while its only consumers (the web login and the admin proxy) already read its shape (owner, 2026-11-02) |

## Consequences

- **Gains:** the api does not reshape a library's answers; the web's Better Auth client and the admin's proxy keep receiving the shapes they already handle; the exception is one prefix, so the rule stays checkable.
- **Costs:**
  - A consumer of `/api/auth/*` handles two error shapes, one of them plain text, so a generic problem handler does not apply on those paths (proposed).
  - The convention now has a named exception that every reviewer must check against the prefix (proposed).
  - Test cost: integration through `app.handle`; no E2E.
- **Verifiable invariants:**
  - `POST /api/auth/organization/update` with an owner's cookie answers 404 with a body that is not `application/problem+json`; sign-up with an invalid e-mail answers 400 with `{ message, code }`; every other unknown route still answers a 404 problem: integration (I74, `plans/L6.1-api-hardening.md`).
  - The api README's error section and the comment in `apps/api/src/utils/problem/index.ts` name the exception and its two shapes: static, a read of those two files at review. L6.1 requires the text but names no check (proposed check).

## Open questions

- Wrapping lost because it intercepts Better Auth's handler responses, coupling the api to the library's internals and breaking on upgrades, while its only consumers (the web login through the Better Auth client, the admin proxy) already read its shape (owner, 2026-11-02)

## Note

Written from the owner's decision of 2026-11-02 as part of a five-decision set (0009 to 0013); the request named one file, but each decision is its own ADR (`DOC-ADR-01`).
