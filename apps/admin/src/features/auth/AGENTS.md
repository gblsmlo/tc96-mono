# features/auth (admin)

The admin side of the auth capability: the session the api holds, and Better Auth's organization, members, invitations, workspaces (teams) and platform admin screens. One folder for all of them (ARCH-APP-02): each part's files carry its name (`organization-*`, `workspaces-*`, `platform-*`).

## Rules

- Every private route lives in `routes/_authed/`. The layout `_authed/route.tsx` reads the session in `beforeLoad` (the server function `getSessionFn`: `fetchSessionUser` on the api's `GET /me`, with the visitor's cookie) and hands the result to `requireSession`, which redirects to `loginUrl(WEB_URL)` when there is no user.
- `getSessionFn` passes on to the browser every `Set-Cookie` the api answers with `GET /me` (the session renewed after 15 days, or cleared when expired), next to the return-to cookie; dropping them lets the browser's cookie expire while the session lives on.
- A server handler adds a `Set-Cookie` with `appendResponseHeader`, never `setResponseHeader`: on a page rendered on the server, the guard, the home and the loaders answer in one response, and a set would drop the cookies the others passed on.
- The requested page never travels in the URL. `getSessionFn` keeps it in the admin's own cookie, named by the required `RETURN_TO_COOKIE_NAME` (each project picks its own; `template:init` does not rename it): `HttpOnly`, `SameSite=Lax`, ten minutes (`lib/return-to.server.ts`).
- The admin home (`routes/_authed/index.tsx`) reads that cookie once through `takeReturnToFn` (`safeRedirect` again, and the cookie is removed) and goes back there.
- The stored page is absolute on the configured `ADMIN_URL`, never on the request's `Host`.
- `createApiClient` forwards the visitor's cookie on every call to the api, and passes every `Set-Cookie` the api answers back to the browser: any protected route renews the session, not only `GET /me`.
- Sign-out is the server function `signOutFn`: it ends the session on the api with the visitor's headers (`signOutOnApi`, through `proxyAuthRequest`), passes the cleared `Set-Cookie` on, then `redirectTo(signInUrl)`.
- The admin has no `/api/auth/*` route, and the api's CORS admits only the web.
- A 403 from the api is shown as a page with its `reason`.

## Read before changing

- [apps/admin/AGENTS.md](../../../AGENTS.md): the rules and commands of the admin.
- [docs/architecture/overview.md](../../../../../docs/architecture/overview.md#74-admin): where a private page, a server function and an api call go (sections 7.3 and 7.4).
- [packages/auth/AGENTS.md](../../../../../packages/auth/AGENTS.md): what the api answers to a session and a permission.
- [test-cases/authentication/](../../../../../test-cases/README.md): the session and return-to scenarios.
