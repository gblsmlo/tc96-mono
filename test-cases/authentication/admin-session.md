# Authentication · Sessão do admin

Origin: `AGENTS.md`, seção Auth, o parágrafo do admin (a sessão lida no `beforeLoad` de `_authed/route.tsx`, `requireSession`, o redirect para `loginUrl(WEB_URL)`); `docs/ARCHITECTURE.md`, seção 7. O admin não tem spec em `.specs/features/`: a regra está documentada nesses dois arquivos.

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-SESSION-01 | Sem usuário, a guarda lança um redirect para a URL de sign-in da web | AGENTS.md § Auth (admin) | automated | unit | critical | smoke, security | `apps/admin/test/session.test.ts::requireSession > without a user, throws a redirect to the sign-in URL` |
| AUTH-SESSION-02 | Com usuário, a guarda devolve como contexto da rota só `{ user, signInUrl }` | AGENTS.md § Auth (admin) | automated | unit | high | regression | `apps/admin/test/session.test.ts::requireSession > with a user, answers the route context with it` |
| AUTH-SESSION-03 | Um visitante sem sessão que abre uma rota privada chega ao sign-in da web | AGENTS.md § Auth (admin) | automated | e2e | critical | smoke, security | `apps/playwright/src/e2e/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-SESSION-04 | Um 401 do `GET /me` vira "sem usuário", nunca um erro | AGENTS.md § Auth (admin) | automated | integration | high | regression | `apps/admin/test/session.test.ts::readSession > 401: no user, the plain sign-in URL, and the page asked for as returnTo` |
| AUTH-SESSION-05 | Uma falha do api diferente de 401 lança para o error boundary, sem redirect | AGENTS.md § Auth (admin) | automated | integration | critical | regression | `apps/admin/test/session.test.ts::readSession > 500: throws, for the error boundary, and never becomes a redirect` |
| AUTH-SESSION-06 | O api que passa de 10 s (`UPSTREAM_TIMEOUT_MS`) é uma falha com `timedOut`, nunca uma espera sem fim | AGENTS.md § Auth (admin) | automated | integration | high | regression | `apps/admin/test/upstream.test.ts::upstreamFetch > past the timeout, rejects with an UpstreamError that says it timed out` |
| AUTH-SESSION-07 | A falha de leitura da sessão mostra a `SessionErrorPage` com "Tentar de novo" | docs/ARCHITECTURE.md § 7 | automated | integration | high | regression | `apps/admin/test/pages.test.tsx::SessionErrorPage > a failure to read the session alerts and offers to try again, inside the workspace layout` |
| AUTH-SESSION-08 | "Tentar de novo" na `SessionErrorPage` relê a sessão pelo `router.invalidate()` | docs/ARCHITECTURE.md § 7 | automated | e2e | normal | regression | |
| AUTH-SESSION-09 | A resposta do `getSessionFn` é `no-store`, então nenhum cache serve a sessão de um visitante a outro | AGENTS.md § Auth (admin) | automated | integration | high | security | |
| AUTH-SESSION-10 | Depois de "Sair", a próxima rota privada volta ao sign-in | AGENTS.md § Auth (admin) | automated | e2e | critical | security | `apps/playwright/src/e2e/auth/sign-out.e2e.ts::"Sair" ends the session, and the next admin route goes back to sign-in` |
| AUTH-SESSION-11 | O sign-out leva ao api o `Origin` do próprio navegador, nunca um escrito pelo admin | AGENTS.md § Auth (admin) | automated | integration | critical | security | `apps/admin/test/sign-out.test.ts::signOutOnApi > posts to the api's sign-out with the visitor's cookie and own Origin, and an empty body` |
| AUTH-SESSION-12 | Todo `Set-Cookie` com que o api apaga a sessão volta ao navegador | AGENTS.md § Auth (admin) | automated | integration | high | regression | `apps/admin/test/sign-out.test.ts::signOutOnApi > answers every Set-Cookie of the api, to clear the session on the browser` |

## Lacunas

- AUTH-SESSION-08: não há prova. O admin não tem preload de DOM, então o clique só é provado em e2e, e o e2e precisa de um jeito de derrubar e subir o api no meio do teste (uma rota de fixture que responde 500 em `/me`). Decide: dono do repositório.
- AUTH-SESSION-09: o `setResponseHeader('cache-control', 'no-store')` de `apps/admin/src/features/auth/api/get-session.ts` não tem teste. Um teste de integração precisa do contexto de request do Start (`test/start-request.ts` já monta um). Decide: dono do repositório.
- AUTH-SESSION-12: a prova cobre `signOutOnApi`, que devolve os `Set-Cookie`; o `setResponseHeader` do `signOutFn` que os grava na resposta só é provado pelo e2e de AUTH-SESSION-10. Decide: dono do repositório.
