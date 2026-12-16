# Authentication · Página pedida (return-to)

Os cenários `proposed` vêm da proposta de guard e redirect de 2026-12-05 (`leaveForHome`) e ainda não têm critério escrito.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| AUTH-RETURN-01 | A página pedida sem sessão é a página aberta depois do login | automated | e2e | critical | smoke | `apps/playwright/src/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-RETURN-02 | A URL do sign-in não carrega nada da página pedida | automated | e2e | high | security | `apps/playwright/src/auth/admin-guard.e2e.ts::an admin route without a session goes to sign-in and comes back to it` |
| AUTH-RETURN-03 | O cookie é `HttpOnly`, `SameSite=Lax`, `Path=/`, com `Max-Age=600` | automated | unit | high | security | `apps/admin/test/return-to.test.ts::the return-to cookie > keeps the page HttpOnly, SameSite=Lax, on every path, for ten minutes` |
| AUTH-RETURN-04 | O cookie é `Secure` quando o admin é servido em https | automated | unit | high | security | `apps/admin/test/return-to.test.ts::the return-to cookie > is Secure when the admin is served over https` |
| AUTH-RETURN-05 | Um caminho que pode ser lido como outro host vira a home do admin | automated | unit | critical | smoke, security | `apps/admin/test/session.test.ts::returnTo > a path another host could be read from falls back to the admin home` |
| AUTH-RETURN-06 | Acima de 2048 caracteres, o caminho pedido vira a home | automated | unit | normal | regression | `apps/admin/test/session.test.ts::returnTo > keeps an encoded path that stays on the admin as it was asked` |
| AUTH-RETURN-07 | O cookie é lido uma vez: depois da home, ele não existe mais | automated | integration | high | regression | `apps/admin/test/auth-request.test.ts::takeReturnTo > answers the page the cookie kept, drops the cookie and is never cached` |
| AUTH-RETURN-08 | O cookie de outro projeto no mesmo host não é lido como a página | automated | unit | normal | security | `apps/admin/test/return-to.test.ts::the return-to cookie > reads only the cookie of its own name: another project's on the same host is not its page` |
| AUTH-RETURN-09 | Um cookie que o visitante escreveu apontando para outro host vira a home | automated | unit | critical | security | `apps/admin/test/return-to.test.ts::the return-to cookie > a cookie the visitor wrote to another host falls back to the home` |
| AUTH-RETURN-10 | Sem página guardada, a home vai para `/tasks` na primeira página | automated | unit | normal, proposed | regression | `apps/admin/test/leave-for-home.test.ts::leaveForHome > without one, redirects to the tasks list on its first page` |
| AUTH-RETURN-11 | Um `?redirect=` para outro host no sign-in é ignorado | automated | e2e | critical | security | `apps/playwright/src/auth/admin-guard.e2e.ts::?redirect=${redirect} is ignored and lands on the admin's home` |
| AUTH-RETURN-12 | Um cookie de retorno para outro host, posto no navegador antes do login, leva à home do admin, sem navegar para fora | automated | e2e | critical | security | `apps/playwright/src/auth/shared-session.e2e.ts::a kept page on another host is never opened: the sign-in leads to the admin home` |
| AUTH-RETURN-13 | A home lê um cookie de retorno para outro host como "nenhuma página" e apaga o cookie | automated | integration | high | security | `apps/admin/test/auth-request.test.ts::takeReturnTo > a kept page on another host answers null, so the home opens, and the cookie is still dropped` |

## Lacunas

- AUTH-RETURN-06: a prova cobre os dois lados do limite, mas estão em dois testes. O de 2048 caracteres a mais está na lista de `a path another host could be read from falls back to the admin home` (`session.test.ts:107`), e o de 2047 em `keeps an encoded path…` (`session.test.ts:115`). Inferência: um teste próprio do limite deixaria o cenário mais fácil de achar, porque hoje o nome dos testes não fala do tamanho. Decide: dono do repositório.
- AUTH-RETURN-10: o cenário não tem critério escrito (`proposed`). Decide: dono do repositório.
