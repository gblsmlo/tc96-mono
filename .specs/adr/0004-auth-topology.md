# 0004. Authenticate only on the public web and share the api's session cookie with the admin

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** triage `.specs/triage/2026-10-31-lemind-baseline.md`, slice S15 (with S8 and S9); PRD CAP-1 (AC-01 to AC-05)
- **Supersedes:** none

## Context

The template has three apps: the public web (Astro), the admin (TanStack Start) and the api (Elysia). Better Auth is
served by the api on `/api/auth/*` and is the only door that creates a user (`AGENTS.md`). CAP-1 asks that an end user
signs up and logs in on the public web and lands on the admin page they asked for, never outside it (AC-01 to AC-05).
The fork lemind-mono already built this topology, but it is recorded only as two `AGENTS.md` lines
(lemind-mono/AGENTS.md:25,27), and the template's api today calls `createAuth` without a cookie domain, has no CORS
and the web is a placeholder (triage S7, S9 facts). Three apps on three hosts need one place that says where the session
is created, which origins the api trusts, and how the cookie reaches the admin.

## Decision

We will authenticate only on the public web, through React islands for `/login` and `/signup` that use the Better Auth
client pointed at the api (`createAuthClient({ baseURL: PUBLIC_API_URL })`), and share the session with the admin
through the api's session cookie, scoped to the parent domain by `AUTH_COOKIE_DOMAIN`.

The cut, per app:

- **web** — owns the login and signup screens and nothing else of auth. After sign-in or sign-up it follows
  `?redirect=` only when that value resolves to `PUBLIC_ADMIN_URL`'s origin; anything else (another origin,
  protocol-relative, unparsable) falls back to the admin's home (lemind-mono/apps/web/src/features/auth/lib/redirect.ts:5-17).
- **admin** — has no login or signup page and no redirect from other names (`/sign-in`, `/auth`). A visitor without a
  session is sent to `${WEB_URL}/login?redirect=<admin path>` (lemind-mono/apps/admin/src/features/auth/guards.ts:5-17);
  logout ends the session and lands on `${WEB_URL}/login`. The admin proxies `/api/auth/*` to the api
  (lemind-mono/apps/admin/src/routes/api/auth/$.ts:7-8), so the admin's browser calls auth on its own origin and its
  data calls go server-side through Eden with the forwarded cookie.
- **api** — the only place that creates users and sessions, and the only place that sets the cookie domain:
  - `AUTH_COOKIE_DOMAIN` set to the parent host (`example.com`) turns on Better Auth's `crossSubDomainCookies` for that
    domain; empty or absent keeps the cookie host-only (`''` is read as absent, lemind-mono/apps/api/src/env.ts:20).
  - `trustedOrigins` is exactly `[WEB_URL, ADMIN_URL]`, both required env values: the web calls Better Auth directly
    from the browser, and the admin's proxied calls carry the admin's `Origin`. No wildcard, no third origin.
  - CORS allows exactly `WEB_URL`, with `credentials: true`; the admin origin is not allowed, because no browser call
    from the admin reaches the api cross-origin (auth goes through the admin's proxy, data through server functions).
    `origin: '*'` is never combined with credentials.

Hosts: in production web `example.com`, admin `app.example.com`, api `api.example.com`, with
`AUTH_COOKIE_DOMAIN=example.com`. **The template's local default** is the three dev servers on `localhost` on their
own ports, with `AUTH_COOKIE_DOMAIN` empty: the host-only cookie set by `localhost:<api port>` is sent to
`localhost:<admin port>` because cookies are not scoped by port, so a fresh clone logs in without any domain set-up.
The `*.localhost` hosts (`<name>.localhost`, `app.<name>.localhost`, `api.<name>.localhost`, each still on its own
port) are an opt-in that mirrors production: commented values in each app's `.env.example`, with
`AUTH_COOKIE_DOMAIN=<name>.localhost`. Locally nothing stands in front of the apps: no dev-proxy package and no
Caddy edge compose ship for now (owner decisions), so every local URL in `WEB_URL`, `ADMIN_URL`, `PUBLIC_ADMIN_URL`,
`PUBLIC_API_URL` and `API_URL` carries its app's port, and the redirect rule compares origins with the port included.

**Axis that decided it:** boundary — one door creates users and sessions (the api), one surface collects credentials
(the web), and the admin only consumes a session it never creates.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Login and signup also in the admin | Two credential surfaces to keep in step, and the admin would own a screen whose only job is to hand back to itself; CAP-1 puts them on the public web |
| Hand the session over in the URL (token in `?redirect=` or a one-time code) | A token in a URL leaks into history, logs and `Referer`; the shared cookie needs no hand-off step |
| Admin's browser calls the api's `/api/auth/*` cross-origin | Needs the admin origin in CORS with credentials and a cross-origin cookie path; the same-origin proxy keeps CORS to one origin |
| Follow any `?redirect=` value | An open redirect from the login page; AC-03 forbids it |
| `AUTH_COOKIE_DOMAIN` set by default locally | A fresh clone on plain `localhost` would carry a domain that does not match its host and the cookie would be dropped; host-only is the default that works with no set-up |
| A local `dev-proxy` routing `*.localhost` on port 80 (as in lemind-mono) | Owner decision: not for now |
| A Caddy edge compose (`docker-compose.edge.yml`, `Caddyfile`, `start:edge`) serving the three hosts over local HTTPS | Owner decision: out of scope for now |

## Consequences

- **Gains:** one place sets the cookie scope (the api's env); the redirect rule is a pure function with unit tests;
  the admin has no credential UI to secure; CORS stays one origin wide.
- **Costs:**
  - Every deployment must put the three apps under one registrable domain; on unrelated domains the shared cookie
    cannot work and this ADR would have to be superseded.
  - Two env values must agree with the hosts: `AUTH_COOKIE_DOMAIN` must be a parent of the web and admin hosts, and
    `WEB_URL`/`ADMIN_URL` must match the real origins byte for byte, or sign-in fails with an origin error.
  - (proposed) A parent-domain cookie is sent to every subdomain of `example.com`, including ones the template does not
    own; a project that hosts third-party content on a subdomain must not set the parent domain.
  - (proposed) The admin carries a proxy route and an extra hop for every auth call.
  - Test cost: the cookie's reach across hosts is browser behaviour, so one E2E journey stays in the suite; everything
    else is unit or integration.
- **Verifiable invariants:**
  - AC-02/AC-03 — `adminRedirectTarget` keeps an admin path or full admin URL and returns the admin home for another origin, `//evil.example`, `javascript:`, empty and unparsable input — unit (`bun test` in `apps/web`).
  - AC-01 — `loginUrl(WEB_URL, path)` returns `${WEB_URL}/login?redirect=<path>` and `requireUser` throws that redirect without a user — unit (`bun test` in `apps/admin`).
  - AC-05 — the logout handler's target is `${WEB_URL}/login` — unit (`bun test` in `apps/admin`).
  - The admin has no `login` or `signup` route file and the web has both — static (a test that globs `apps/admin/src/routes` and `apps/web/src/pages`).
  - With `AUTH_COOKIE_DOMAIN=example.com`, sign-up's `Set-Cookie` carries `Domain=example.com`; with it empty, no `Domain` attribute — integration (`app.handle` in `apps/api/test`; `curl -i` in the report).
  - `AUTH_COOKIE_DOMAIN=''` parses as absent and an invalid hostname is rejected at boot — unit (env schema test).
  - A sign-in `POST /api/auth/sign-in/email` with an `Origin` other than `WEB_URL` or `ADMIN_URL` is refused, and from either is accepted — integration (`app.handle`).
  - A CORS preflight from `WEB_URL` answers `Access-Control-Allow-Origin: <WEB_URL>` and `Access-Control-Allow-Credentials: true`; from `ADMIN_URL` or any other origin it answers no `Access-Control-Allow-Origin` — integration (`app.handle`; `curl -i -X OPTIONS` in the report).
  - The admin's `/api/auth/*` forwards method, path, body and cookie to `API_URL` and relays `Set-Cookie` back — unit (`proxyAuthRequest` with an injected `fetch`).
  - Sign-in on the web with `?redirect=<admin path>` lands on that admin path signed in, on the local default hosts — E2E (Playwright, one journey): only a real browser proves the cookie set by the api's host is sent to the admin's host.

## Open questions

- [GAP: does every target browser accept `Domain=<name>.localhost` on the opt-in `*.localhost` hosts? The decision relies on it only for the opt-in, not the default; verify once with the E2E journey run on those hosts — decides: qa-engineer]
