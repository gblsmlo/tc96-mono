# @tc96/auth-actions

The framework-free client side of the auth family (ADR-0003): sign in, sign up and sign out by email over a [Better Auth](https://better-auth.com) client, the pt-BR messages and toasts of those flows, the redirect and the rule of a safe `?redirect=`, and, in the entry `./server`, the handlers of an app server that proxies `/api/auth/*` to the api (the proxy, the session read through `GET /me` and the login URL). No React: `@tc96/auth-hooks` and `@tc96/auth-forms` build on it (`forms → hooks → actions → schemas`).

It imports only `@tc96/auth-schemas/validators` from the family, and only as a type (`SignInInput`, `SignUpInput`). Two entries, one platform each, and neither bundle imports a package:

| Entry | Platform | Exports |
| --- | --- | --- |
| `@tc96/auth-actions` | browser (`src/index.ts`) | `signInWithEmail`, `signUpWithEmail`, `signOut`, `signOutThroughProxy`, `redirectTo`, `loginUrl`, `safeRedirect`, `AUTH_ERROR_MESSAGES`, `EMAIL_TAKEN_CODE`, `authErrorMessage`, `authFeedback` |
| `@tc96/auth-actions/server` | server (`src/server.ts`) | `proxyAuthRequest`, `fetchSessionUser`, `loginUrl`, `safeRedirect` |

`loginUrl` and `safeRedirect` are in both, from one source each: each bundle carries its own copy, so the two are equal in behavior but not the same function object.

No third-party runtime dependency: the consumer creates its Better Auth client (`better-auth` is the consumer's own dependency) and passes it in; `AuthClient` is a structural type, so nothing in this package's code or types imports `better-auth`.

## The client and `AuthResult`

Every client action takes the consumer's Better Auth client as its first argument. `AuthClient` is the part of it the actions use (`signIn.email`, `signUp.email`, `signOut`, `getSession`); `createAuthClient` from `better-auth/client` or `better-auth/react` satisfies it:

```ts
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })
```

A client action never throws for a credential error. It resolves to an `AuthResult`:

```ts
type AuthResult = { ok: true } | { ok: false; code?: string; message: string; field?: 'email' }
```

`message` is ready to show (the pt-BR text of Better Auth's `code`, else the server's message, else the action's fallback), `code` is Better Auth's, and `field: 'email'` marks the one error that belongs to a field: an email already registered. A network failure of the client is not a credential error and is not caught.

## Client actions

| Function | Usage |
| --- | --- |
| `signInWithEmail(client, input)` | `const result = await signInWithEmail(authClient, { email, password })`: trims the email; fallback message `Não foi possível autenticar.` |
| `signUpWithEmail(client, input)` | `const result = await signUpWithEmail(authClient, { name, email, password })`: trims name and email; fallback `Não foi possível criar a conta.`; `field: 'email'` when `code === EMAIL_TAKEN_CODE` |
| `signOut(client)` | `const result = await signOut(authClient)`: fallback `Não foi possível sair.` |
| `redirectTo(url)` | `redirectTo(env.PUBLIC_ADMIN_URL)`: `window.location.assign(url)`, the only function here that touches `window` |

## The redirect rule

`safeRedirect(value, appUrl)` is the one rule for following a `?redirect=` (or building a `returnTo`) back to an app, in both entries: the admin's server builds its `returnTo` with it (`absoluteReturnTo`), and the web's sign-in and sign-up pages follow the `?redirect=` they get with it.

```ts
const target = safeRedirect(new URLSearchParams(location.search).get('redirect'), env.PUBLIC_ADMIN_URL)
redirectTo(target)
```

It answers `value` made absolute on `appUrl`'s origin, still encoded as it was asked, or the home of `appUrl` (its origin with `/`) when `value` could lead anywhere else. `appUrl` must be an absolute `http:`/`https:` URL: anything else (`foo:bar`, whose origin is `"null"`) throws a `TypeError`. It takes a path that starts with a single `/` or an absolute `http:`/`https:` URL, and falls back to the home when `value`:

- is `null`, `undefined` or empty, or longer than 4096 characters, or resolves to an absolute URL longer than 4096 characters (the cap is on the answer, so an answer passed back in is accepted unchanged: `safeRedirect(safeRedirect(x, a), a) === safeRedirect(x, a)`, which the web relies on when it carries the target from one auth page to the other);
- starts with `//`, even `//<the app's own host>/x`: a protocol-relative URL is never a path;
- is neither a path nor an http(s) URL (`evil.example`, `javascript:alert(1)`, `data:`, `blob:http://<the app>/…`, whose origin is the app's), or carries credentials (`http://user@<the app>/`);
- or it, or any of its percent-decoded forms (decoded until it stops changing, at most 4 times), holds a control character or `\` (raw or encoded: `/%00`, `/%0a`, `/%5C`; the URL parser drops a tab or newline and reads `\` as `/`, so `/\evil` and `/<tab>/evil` would become `//evil`), starts with `//`, or resolves to another origin or to a pathname that starts with `//`: `//evil`, `https://evil`, `/..//evil` (normalised to `//evil`), `/%2e%2e%2f%2fevil`, `/%2F%2Fevil` and `/%252F%252Fevil` all come back home, so no reader that decodes the URL again can find another host. A query with an encoded control character (`?q=a%0Ab`) comes back home too: the rule does not tell the path from the query.

## Messages and toasts

| Export | Usage |
| --- | --- |
| `AUTH_ERROR_MESSAGES` | The pt-BR text of the six codes of the email flows: `INVALID_EMAIL`, `INVALID_PASSWORD`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (`Este e-mail já está cadastrado. Tente entrar.`) and `INVALID_EMAIL_OR_PASSWORD` (`E-mail ou senha incorretos.`) |
| `EMAIL_TAKEN_CODE` | `'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'` |
| `authErrorMessage(error, fallback)` | `authErrorMessage(error, 'Não foi possível autenticar.')`: the text of a known code, else `error.message`, else `fallback` |
| `authFeedback` | `toastManager.add(result.ok ? authFeedback.signIn.success : authFeedback.signIn.failure(result.message))`: `signIn` (`Falha ao entrar`, `Bem-vindo de volta`) and `signUp` (`Falha ao criar conta`, `Conta criada`), each an `AuthFeedbackToast` (`{ title, description, type: 'error' \| 'success' }`) |

## Server handlers

For an app (an admin on TanStack Start, for example) that keeps the api URL off the browser and serves `/api/auth/*` on its own origin. `proxyAuthRequest` and `fetchSessionUser` come from `@tc96/auth-actions/server` (they run in the app's server, never in the browser); `signOutThroughProxy` runs in the browser and comes from `@tc96/auth-actions`; `loginUrl` is in both:

| Function | Usage |
| --- | --- |
| `proxyAuthRequest(request, apiUrl)` | In the `/api/auth/$` route, one handler for both methods (sign-in and sign-up are `POST`, the session read is `GET`): `const handler = ({ request }) => proxyAuthRequest(request, process.env.API_URL)` and `handlers: { GET: handler, POST: handler }`. `apiUrl` is the api's origin (scheme and host, no path, such as `http://localhost:3001`): an `apiUrl` with a path throws instead of dropping it, and a request path starting with `//` throws instead of reaching another host. Keeps method, path, query and body, drops the hop-by-hop headers of RFC 9110 §7.6.1 (`connection`, `keep-alive`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding`, `upgrade`) with `host` and `content-length`, never follows a redirect (`redirect: 'manual'`), and answers without `connection`, `keep-alive`, `transfer-encoding`, `content-encoding` and `content-length` (every `set-cookie` is kept). A network failure of the api propagates: the route decides its status. |
| `fetchSessionUser<TUser>(apiUrl, cookie, { path, fetch })` | `const user = await fetchSessionUser<User>(process.env.API_URL, getRequestHeader('cookie'))`: `GET /me` (or `path`) with the cookie; `null` only on 401, and any other failed status throws an `Error` naming it. |
| `signOutThroughProxy(proxyBase, fetch)` | `await signOutThroughProxy(); redirectTo(loginUrl(webUrl))`: `POST ${proxyBase}/sign-out` (`/api/auth` by default), throws when it fails, and never navigates. |
| `loginUrl(webUrl, { returnTo, path })` | `throw redirect({ href: loginUrl(webUrl, { returnTo: location.href }) })`: `path` on `webUrl` (`/sign-in` by default), with `returnTo` in `?redirect=`. |

`proxyAuthRequest` and `fetchSessionUser` take an optional `{ fetch }` and `signOutThroughProxy` a `fetch` argument (`globalThis.fetch` by default), so a test passes a double instead of reaching the network.

## Development

A source workspace with no build: its `exports` and those of `@tc96/auth-schemas` point at the TypeScript source, and the apps bundle it. The tests run without a DOM and without network: a fake client, a fake `fetch`, a real `Request` for the proxy, and a minimal `window` that `test/redirect-to.test.ts` installs and removes.

```bash
bun test              # the actions, the handlers, entry purity and the bundle
bun run typecheck     # includes the type-level proof that Better Auth's client satisfies AuthClient
```

- One test file per source file (`test/<file>.test.ts`); `test/auth-client.test.ts` also runs the actions on a real `createAuthClient` from `better-auth/client`, its HTTP answered by `customFetchImpl`.
- `test/entries.test.ts` pins, for each entry, the imports of its source (relative files, plus `better-auth` and `@tc96/auth-schemas/validators` as types only), its platform, that its bundle (built for the platform's target) imports no package, and its public export list (eleven values in `.`, four in `./server`).
- `test/both-entries.test.ts` builds both entries and proves the two copies of `loginUrl` and of `safeRedirect` answer the same.
