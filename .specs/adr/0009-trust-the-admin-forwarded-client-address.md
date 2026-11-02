# 0009. The api trusts the admin's forwarded client address only when the shared proxy secret matches

- **Status:** Accepted
- **Date:** 2026-11-02
- **Origin:** owner decisions of 2026-11-02; delivery layers `.specs/delivery/2026-10-31-get-started-baseline/plans/L6.1-api-hardening.md` and `plans/L6.2-admin-hardening.md` (G3 of L4b, ASVS 2.2.1)
- **Supersedes:** none

## Context

ADR-0004 serves Better Auth on the api and reaches it from the admin through the admin's same-origin `/api/auth/*` proxy. Behind that proxy the api sees the admin server as the connecting peer, so Better Auth's rate limit counts every sign-in made through the admin under one address: all users share one bucket. The api sets no `advanced.ipAddress` today (`packages/core/auth/src/builder.ts:109-112`). Production keeps the rate limit on (ASVS 2.2.1), so the client address has to reach Better Auth. A forwarded address is worth trusting only when the caller is known to be the admin. This ADR amends ADR-0004 by adding a client-address rule to the api's auth surface; ADR-0004's text is not changed.

## Decision

We will have the admin send the address of its own connecting peer in `x-tc96-client-ip`, and the shared secret in `x-tc96-proxy-secret` (env `AUTH_PROXY_SECRET`, held by both the admin and the api), on each `/api/auth/*` call. The api will read `x-tc96-client-ip` for Better Auth's rate limit only when the secret matches; otherwise it counts its own connecting peer. The trust is one hop. A load-balanced deployment, which would need more hops, is out of this delivery.

**Axis that decided it:** boundary. The api trusts a caller's address only on proof that the caller is the admin.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Trust `x-forwarded-for`, `x-real-ip` or `x-tc96-client-ip` as the client sent it | A client sets its own address and gets a fresh rate-limit bucket on each request (G3 of L4b). The admin never forwards a browser's value: it sets its own peer's address. |
| Trust the forwarded address without a secret | A caller that reaches the api directly could choose its own address. With the secret, the forwarded value comes only from the admin. |
| Count every admin sign-in under the admin's own address (the current state) | Every user shares one rate-limit bucket. This is the defect the decision closes. |

## Consequences

- **Gains:** Better Auth's rate limit counts each user's address behind the admin; a browser that calls the api directly is counted under its own peer; a forged header without the secret changes nothing.
- **Costs:**
  - One secret is shared by the admin and the api and is kept in both `.env` files and in the platform's config. `AUTH_PROXY_SECRET` is optional: when it is absent the forwarded address is never trusted, so every admin user shares the admin's bucket again.
  - A mismatch between the two sides' secrets fails silently: the api counts the admin's peer and raises no error (proposed).
  - A leaked secret lets any caller choose its rate-limit address (proposed).
  - Trust is one hop. A deployment behind a second proxy or a load balancer would count the wrong address; that is out of this delivery.
  - Test cost: unit (the env rule, the admin's forwarding) and integration through `app.handle` (the api's trust rule). No E2E.
- **Verifiable invariants:**
  - With `AUTH_PROXY_SECRET` set, sign-in attempts that carry the secret and `x-tc96-client-ip: 203.0.113.1` exhaust that address's limit (429), while attempts from `203.0.113.2` still answer 401 or 200. A forged `x-tc96-client-ip` with no secret, or a wrong one, counts under the connecting peer and never under the forged address. With the variable unset the header is never trusted: integration through `app.handle` (I73, `plans/L6.1-api-hardening.md`).
  - `AUTH_PROXY_SECRET=''` parses as absent, a 31-character value is rejected at boot and a 32-character value is accepted: unit on the env schema (I75, L6.1).
  - The admin's proxy sets `x-tc96-client-ip` to its own peer, replacing the browser's value, and sends `x-tc96-proxy-secret` only when a secret is set: unit on `proxyAuthRequest` (I76, `plans/L6.2-admin-hardening.md`).
  - The secret and `API_URL` stay out of the browser bundle: static, the admin build test over `.output/public` (I79, L6.2).

## Open questions

- Rotation is a coordinated redeploy: admin and api change `AUTH_PROXY_SECRET` together; a second accepted value for an overlap window is left to a later delivery (owner, 2026-11-02)

## Note

Written from the owner's decision of 2026-11-02 as part of a five-decision set (0009 to 0013); the request named one file, but each decision is its own ADR (`DOC-ADR-01`).
