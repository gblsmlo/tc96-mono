# Authentication · Página pedida (return-to)

Origin: `.specs/features/AUTH-02-safe-redirect/spec.md` (AC-1, AC-3); `AGENTS.md`, seção Auth, o parágrafo do admin (o cookie `RETURN_TO_COOKIE_NAME`, `takeReturnToFn`); `apps/admin/README.md`, passo 3 do fluxo. Os cenários `proposed` vêm da proposta de guard e redirect de 2026-12-05 (`leaveForHome`) e ainda não têm critério escrito.

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-RETURN-01 | A página pedida sem sessão é a página aberta depois do login | AGENTS.md § Auth (admin) | automated | e2e | critical | smoke | `apps/playwright/src/e2e/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-RETURN-02 | A URL do sign-in não carrega nada da página pedida | AGENTS.md § Auth (admin) | automated | e2e | high | security | `apps/playwright/src/e2e/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-RETURN-03 | O cookie é `HttpOnly`, `SameSite=Lax`, `Path=/`, com `Max-Age=600` | AGENTS.md § Auth (admin) | automated | unit | high | security | `apps/admin/test/return-to.test.ts::the return-to cookie > keeps the page HttpOnly, SameSite=Lax, on every path, for ten minutes` |
| AUTH-RETURN-04 | O cookie é `Secure` quando o admin é servido em https | AGENTS.md § Auth (admin) | automated | unit | high | security | `apps/admin/test/return-to.test.ts::the return-to cookie > is Secure when the admin is served over https` |
| AUTH-RETURN-05 | Um caminho que pode ser lido como outro host vira a home do admin | AUTH-02 AC-1, AC-3 | automated | unit | critical | smoke, security | `apps/admin/test/session.test.ts::returnTo > a path another host could be read from falls back to the admin home` |
| AUTH-RETURN-06 | Acima de 2048 caracteres, o caminho pedido vira a home | AGENTS.md § Auth (admin) | automated | unit | normal | regression | `apps/admin/test/session.test.ts::returnTo > keeps an encoded path that stays on the admin as it was asked` |
| AUTH-RETURN-07 | O cookie é lido uma vez: depois da home, ele não existe mais | AGENTS.md § Auth (admin) | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-RETURN-08 | O cookie de outro projeto no mesmo host não é lido como a página | AGENTS.md § Auth (admin) | automated | unit | normal | security | `apps/admin/test/return-to.test.ts::the return-to cookie > reads only the cookie of its own name: another project's on the same host is not its page` |
| AUTH-RETURN-09 | Um cookie que o visitante escreveu apontando para outro host vira a home | AUTH-02 AC-1 | automated | unit | critical | security | `apps/admin/test/return-to.test.ts::the return-to cookie > a cookie the visitor wrote to another host falls back to the home` |
| AUTH-RETURN-10 | Sem página guardada, a home vai para `/tasks` na primeira página | proposed | automated | unit | normal | regression | |
| AUTH-RETURN-11 | Um `?redirect=` para outro host no sign-in é ignorado | AUTH-02 AC-4 | automated | e2e | critical | security | `apps/playwright/src/e2e/auth/admin-guard.e2e.ts::?redirect=${redirect} is ignored and lands on the admin's home` |

## Lacunas

- AUTH-RETURN-06: a prova cobre os dois lados do limite, mas estão em dois testes. O de 2048 caracteres a mais está na lista de `a path another host could be read from falls back to the admin home` (`session.test.ts:107`), e o de 2047 em `keeps an encoded path…` (`session.test.ts:115`). Inferência: um teste próprio do limite deixaria o cenário mais fácil de achar, porque hoje o nome dos testes não fala do tamanho. Decide: dono do repositório.
- AUTH-RETURN-07: provado só em e2e. Um teste de integração do `takeReturnToFn` (lê, apaga, devolve) seria mais barato e rodaria no gate. Decide: dono do repositório.
- AUTH-RETURN-10: depende de extrair `leaveForHome` para `features/auth/lib/`. Hoje a decisão está na rota (`apps/admin/src/routes/_authed/index.tsx`), sem teste unitário. Decide: dono do repositório, ao aprovar a proposta.
