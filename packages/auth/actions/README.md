# @tc96/auth-actions

The framework-free client side of the auth family: sign in, sign up and sign out by email over a [Better Auth](https://better-auth.com) client, the password reset (asking for the link, setting the new password), the pt-BR messages and toasts of those flows, the redirect and the rule of a safe `?redirect=`, and, in the entry `./server`, the handlers of an app server that proxies `/api/auth/*` to the api (the proxy, the session read through `GET /me` and the login URL). No React: `@tc96/auth-hooks` and `@tc96/auth-forms` build on it (`forms → hooks → actions → schemas`).

It imports only `@tc96/auth-schemas/validators` from the family, and only as a type (`SignInInput`, `SignUpInput`, `RequestPasswordResetInput`, `ResetPasswordInput`). Two entries, one platform each, and neither bundle imports a package:

| Entry | Platform | Exports |
| --- | --- | --- |
| `@tc96/auth-actions` | browser (`src/index.ts`) | `signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`, `signOut`, `getInvitation`, `acceptInvitation`, `rejectInvitation`, `redirectTo`, `loginUrl`, `safeRedirect`, `AUTH_ERROR_MESSAGES`, `EMAIL_TAKEN_CODE`, `INVALID_TOKEN_CODE`, `NETWORK_ERROR_MESSAGE`, `authErrorMessage`, `authFeedback` |
| `@tc96/auth-actions/server` | server (`src/server.ts`) | `proxyAuthRequest`, `fetchSessionUser`, `loginUrl`, `safeRedirect` |

`loginUrl` and `safeRedirect` are in both, from one source each: each bundle carries its own copy, so the two are equal in behavior but not the same function object.

No third-party runtime dependency: the consumer creates its Better Auth client (`better-auth` is the consumer's own dependency) and passes it in; `AuthClient` is a structural type, so nothing in this package's code or types imports `better-auth`.

## The client and `AuthResult`

Every client action takes the consumer's Better Auth client as its first argument. `AuthClient` is the part of it the actions use (`signIn.email`, `signUp.email`, `signOut`, `getSession`, `requestPasswordReset`, `resetPassword`); `createAuthClient` from `better-auth/client` or `better-auth/react` satisfies it. A hand-written double must carry all six calls:

```ts
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({ baseURL: import.meta.env.PUBLIC_API_URL })
```

A client action never throws, for a credential error or for a network failure. It resolves to an `AuthResult`:

```ts
type AuthResult = { ok: true } | { ok: false; code?: string; message: string; field?: 'email' }
```

`message` is ready to show (the pt-BR text of Better Auth's `code`, else the rate limiter's text when the status is 429, else the server's message, else the action's fallback), `code` is Better Auth's, and `field: 'email'` marks the one error that belongs to a field: an email already registered. A call that never reaches the api (better-fetch rejects when `fetch` fails: no network, the api down, CORS refused) resolves to `{ ok: false, message: NETWORK_ERROR_MESSAGE }` (`Sem conexão com o servidor. Tente de novo.`), with no code; so a form always ends a submit in one of its callbacks, offline too.

## The sign-up contract: `verificationRequired`

`signUpWithEmail` resolves to a `SignUpResult`, the `AuthResult` whose success says whether the account still waits for its email to be verified:

```ts
type SignUpResult = { ok: true; verificationRequired: boolean } | { ok: false; code?: string; message: string; field?: 'email' }
```

It is read from Better Auth's answer, not from an option the client cannot know: `POST /sign-up/email` (Better Auth 1.7.14, `api/routes/sign-up.ts`) answers `{ token, user }` with the new session's token, or `{ token: null, user }` when it opened no session. With the api's `emailAndPassword.requireEmailVerification: true` (set by `createAuth` when the app injects `sendVerificationEmail`, AUTH-03) that is every sign-up. So, on a success answer:

| `data` | Result |
| --- | --- |
| `{ token: '<string>' }` | `{ ok: true, verificationRequired: false }`: a session |
| `{ token: null }` | `{ ok: true, verificationRequired: true }`: no session, the email must be verified |
| `null`, `{}`, an empty body, a token of another type | `{ ok: false, message: 'Não foi possível criar a conta.' }`: fails closed, never a session |
| absent (a test double that answers only `{ error: null }`) | `{ ok: true, verificationRequired: false }`, as before this contract |

Two consequences:

- With `verificationRequired: true` there is no session cookie: the consumer must not go where a session is needed (the admin would send the visitor back to sign in). It shows "check your email" instead; the forms call `onVerificationRequired`, never `onSuccess`.
- Under `requireEmailVerification`, Better Auth answers an email already registered with the same `token: null` (and a synthetic user) instead of `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`, so the answer does not tell whether the email has an account. `field: 'email'` only comes back without that option.

`autoSignIn: false` also answers `token: null`; the template does not set it, and a project that does gets `verificationRequired: true` for the same reason: no session was opened.

## Client actions

| Function | Usage |
| --- | --- |
| `signInWithEmail(client, input)` | `const result = await signInWithEmail(authClient, { email, password })`: trims the email; fallback message `Não foi possível autenticar.`; an unverified email under `requireEmailVerification` is `code: 'EMAIL_NOT_VERIFIED'` |
| `signUpWithEmail(client, input, { callbackURL })` | `const result = await signUpWithEmail(authClient, { name, email, password }, { callbackURL: adminUrl })`: trims name and email; resolves `{ ok: true, verificationRequired }` (above); `callbackURL`, when given, is where the verification link lands once the email is verified (Better Auth's, on a trusted origin); fallback `Não foi possível criar a conta.`; `field: 'email'` when `code === EMAIL_TAKEN_CODE` |
| `requestPasswordReset(client, input, { redirectTo })` | `const result = await requestPasswordReset(authClient, { email }, { redirectTo: resetPageUrl })` (`resetPageUrl` is the absolute URL of the web's `/reset-password`): trims the email; POST `/request-password-reset`. The link in the email goes to the api, which sends the visitor to `redirectTo` with `?token=`, or with `?error=INVALID_TOKEN` when the link is unknown or expired. `{ ok: true }` whether the account exists or not (Better Auth does not tell, and the consumer must not either); fallback `Não foi possível enviar o link de redefinição.` |
| `resetPassword(client, input)` | `const result = await resetPassword(authClient, { token, password })`: POST `/reset-password` with `{ newPassword, token }`, both as given; a link unknown, expired or already used is `code: INVALID_TOKEN_CODE` (`Este link é inválido ou expirou. Peça um novo.`); opens no session; fallback `Não foi possível redefinir a senha.` |
| `signOut(client)` | `const result = await signOut(authClient)`: fallback `Não foi possível sair.` |
| `getInvitation(client, id)` | `const result = await getInvitation(authClient, id)`: GET `/organization/get-invitation`; resolves `{ ok: true, invitation }` (`id`, `email`, `role`, `organizationName`, `inviterEmail`, `expiresAt`), or `{ ok: false }` with the pt-BR message of a recipient signed in with another email (`YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION`), an email not verified (`EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION`) or an invitation that is no longer pending. The client needs the organization plugin (`InvitationClient`); `createAuthClient` of `@tc96/auth-hooks` has it |
| `acceptInvitation(client, id)` | `const result = await acceptInvitation(authClient, id)`: the recipient becomes a member with the invited role, and the organization the active one; fallback `Não foi possível aceitar o convite.` |
| `rejectInvitation(client, id)` | `const result = await rejectInvitation(authClient, id)`: the invitation is no longer pending; fallback `Não foi possível recusar o convite.` |
| `redirectTo(url)` | `redirectTo(env.PUBLIC_ADMIN_URL)`: `window.location.assign(url)`, the only function here that touches `window` |

The reset sender and the verification sender are the api's (AUTH-03): without `sendResetPassword`, `requestPasswordReset` resolves `code: 'RESET_PASSWORD_DISABLED'`. Better Auth rate-limits `/request-password-reset` to 3 calls a minute and `/sign-in`, `/sign-up` to 3 every 10 seconds by default (when its rate limiter is on, as in production); the 429 has no code and resolves with `Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.` (no duration: the windows differ).

Better Auth checks the origin of every call and the URLs it carries (`callbackURL` of the sign-up, `redirectTo` of the reset request) against its trusted origins: a page on an untrusted origin is `INVALID_ORIGIN`, an untrusted URL `INVALID_CALLBACK_URL` or `INVALID_REDIRECT_URL`, each with a pt-BR message that sends the visitor to support, since only the deploy can fix it (the api's `WEB_URL` and `ADMIN_URL` must match the web's `PUBLIC_*` URLs).

## The redirect rule

`safeRedirect(value, appUrl)` is the one rule for following a page back to an app, in both entries: the admin's server builds the page it keeps in its return-to cookie with it (`absoluteReturnTo`), and reads that cookie back through it (`readReturnTo`). The web no longer follows a `?redirect=`; the example below is the shape for an app that still does.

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
| `AUTH_ERROR_MESSAGES` | The pt-BR text of the sixteen codes of the email, reset and verification flows, of the origin checks and of the api's own codes (`@tc96/auth-schemas/errors`): `INVALID_EMAIL`, `INVALID_PASSWORD`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (`Este e-mail já está cadastrado. Tente entrar.`), `INVALID_EMAIL_OR_PASSWORD` (`E-mail ou senha incorretos.`), `EMAIL_NOT_VERIFIED` (`Confirme seu e-mail antes de entrar. Abra o link que enviamos para você.`), `INVALID_TOKEN` and `TOKEN_EXPIRED` (both `Este link é inválido ou expirou. Peça um novo.`), `RESET_PASSWORD_DISABLED` (`A redefinição de senha não está disponível no momento.`) `USER_NOT_FOUND` (`Não encontramos essa conta.`), `INVALID_ORIGIN` (`Esta página não está autorizada a acessar sua conta. Fale com o suporte.`), `INVALID_CALLBACK_URL` and `INVALID_REDIRECT_URL` (both `O endereço de retorno não é permitido. Fale com o suporte.`), `FORBIDDEN_ORIGIN` (the text of `INVALID_ORIGIN`) and `TOO_MANY_ATTEMPTS` (`Muitas tentativas para este e-mail. Aguarde alguns minutos e tente de novo.`, the limit per email, over the generic 429 message) |
| `EMAIL_TAKEN_CODE` | `'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'` |
| `INVALID_TOKEN_CODE` | `'INVALID_TOKEN'`: a reset link unknown, expired or already used (`resetPassword`), and the `?error=` Better Auth adds to the reset page's URL for such a link |
| `NETWORK_ERROR_MESSAGE` | `'Sem conexão com o servidor. Tente de novo.'`: what every client action resolves to when the client call rejects (`fetch` failed) |
| `authErrorMessage(error, fallback)` | `authErrorMessage(error, 'Não foi possível autenticar.')`: the text of a known code, else `Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.` when `error.status` is 429 (Better Auth's rate limiter sends no code), else `error.message`, else `fallback`. A page that reads `?error=INVALID_TOKEN` shows `authErrorMessage({ code }, fallback)` |
| `authFeedback` | `toastManager.add(result.ok ? authFeedback.signIn.success : authFeedback.signIn.failure(result.message))`, each an `AuthFeedbackToast` (`{ title, description, type: 'error' \| 'success' }`): `signIn` (`Falha ao entrar`, `Bem-vindo de volta`); `signUp` (`Falha ao criar conta`, `Conta criada`, and `verificationRequired`: `Confirme seu e-mail`, whose text does not say a link was sent, since an email already registered gets the same answer and, unless the api wires `onExistingUserSignUp`, no email); `requestPasswordReset` (`Falha ao enviar o link`, `Confira seu e-mail`, whose text does not tell whether the account exists); `resetPassword` (`Falha ao redefinir a senha`, `Senha redefinida`) |

## Server handlers

For an app (an admin on TanStack Start, for example) that keeps the api URL off the browser and serves `/api/auth/*` on its own origin. `proxyAuthRequest` and `fetchSessionUser` come from `@tc96/auth-actions/server` (they run in the app's server, never in the browser); `loginUrl` is in both:

| Function | Usage |
| --- | --- |
| `proxyAuthRequest(request, apiUrl)` | In the `/api/auth/$` route, one handler for both methods (sign-in and sign-up are `POST`, the session read is `GET`): `const handler = ({ request }) => proxyAuthRequest(request, process.env.API_URL)` and `handlers: { GET: handler, POST: handler }`. `apiUrl` is the api's origin (scheme and host, no path, such as `http://localhost:3001`): an `apiUrl` with a path throws instead of dropping it, and a request path starting with `//` throws instead of reaching another host. Keeps method, path, query and body, drops the hop-by-hop headers of RFC 9110 §7.6.1 (`connection`, `keep-alive`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding`, `upgrade`) with `host` and `content-length`, never follows a redirect (`redirect: 'manual'`), and answers without `connection`, `keep-alive`, `transfer-encoding`, `content-encoding` and `content-length` (every `set-cookie` is kept). A network failure of the api propagates: the route decides its status. |
| `fetchSessionUser<TUser>(apiUrl, cookie, { path, fetch, onSetCookie })` | `const user = await fetchSessionUser<User>(process.env.API_URL, getRequestHeader('cookie'), { onSetCookie: (cookies) => setResponseHeader('set-cookie', cookies) })`: `GET /me` (or `path`) with the cookie; `null` only on 401, and any other failed status throws an `Error` naming it. `onSetCookie` receives every `Set-Cookie` the api answered (the renewed session cookie, or the cleared one of an expired session), on a 200 or a 401: pass them on to the browser, or its cookie expires while the session lives on. |
| `loginUrl(webUrl, { returnTo, path })` | `throw redirect({ href: loginUrl(webUrl, { returnTo: location.href }) })`: `path` on `webUrl` (`/sign-in` by default), with `returnTo` in `?redirect=`. |

`proxyAuthRequest` and `fetchSessionUser` take an optional `{ fetch }` (`globalThis.fetch` by default), so a test passes a double instead of reaching the network.

## Development

A source workspace with no build: its `exports` and those of `@tc96/auth-schemas` point at the TypeScript source, and the apps bundle it. The tests run without a DOM and without network: a fake client, a fake `fetch`, a real `Request` for the proxy, and a minimal `window` that `test/redirect-to.test.ts` installs and removes.

```bash
bun test              # the actions, the handlers, entry purity and the bundle
bun run typecheck     # includes the type-level proof that Better Auth's client satisfies AuthClient
```

- One test file per source file (`test/<file>.test.ts`); `test/auth-client.test.ts` also runs the actions on a real `createAuthClient` from `better-auth/client`, its HTTP answered by `customFetchImpl`: the two sign-up answers (`token` and `token: null`) and the malformed ones (an empty or `null` body, no token), the reset calls' paths and bodies, a 429, an `INVALID_TOKEN`, and every action on a client whose `customFetchImpl` throws.
- `test/entries.test.ts` pins, for each entry, the imports of its source (relative files, `better-auth` and `@tc96/auth-schemas/validators` as types only, and `@tc96/auth-schemas/errors` as values in `.`), its platform, that its bundle (built for the platform's target) imports only `@tc96/auth-schemas/errors` in `.` and no package in `./server`, and its public export list (fifteen values in `.`, four in `./server`).
- `test/both-entries.test.ts` builds both entries and proves the two copies of `loginUrl` and of `safeRedirect` answer the same.
