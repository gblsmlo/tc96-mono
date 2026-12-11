# Authentication · Pedir o link de redefinição

A página usa o bloco `ForgotPassword6` com os textos neutros passados em `labels`. O limite é a regra padrão do Better Auth 1.7.14 (`/request-password-reset`: 3 por 60 s, `node_modules/better-auth/dist/api/rate-limiter/index.mjs:313`). Definir a senha nova com o link é AUTH-RESET.

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| AUTH-FORGOT-01 | O pedido para o e-mail de uma conta entrega um link de redefinição | automated | integration | critical | regression | `packages/auth/config/test/email.test.ts::with sendResetPassword > the request hands a token to the sender; the new password signs in, the old one fails, the token works once` |
| AUTH-FORGOT-02 | A confirmação do pedido não diz se a conta existe | automated | integration | critical | security | `apps/web/test/auth-pages.test.tsx::the forgot password page > sends the reset link to /reset-password on the web origin, then says to check the inbox`; `apps/playwright/src/auth/password-reset.e2e.ts::an email with no account gets the same neutral screen, and no link is sent` |
| AUTH-FORGOT-03 | Um e-mail sem conta não recebe link | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendResetPassword > an unknown email gets the same answer and sends nothing` |
| AUTH-FORGOT-04 | O link aponta para `/reset-password` na origem da web | automated | integration | high | security | `apps/web/test/auth-pages.test.tsx::the forgot password page > sends the reset link to /reset-password on the web origin, then says to check the inbox` |
| AUTH-FORGOT-05 | "Reenviar e-mail" pede o link de novo para o mesmo endereço | automated | integration | normal | regression | `apps/web/test/auth-pages.test.tsx::the forgot password page > "Reenviar e-mail" asks for the link again for the same address` |
| AUTH-FORGOT-06 | Um pedido que falha mostra a mensagem sem sair do formulário | automated | integration | high | regression | `apps/web/test/auth-pages.test.tsx::the forgot password page > a failed request shows the message and stays on the form` |
| AUTH-FORGOT-07 | O 4º pedido em 60 s do mesmo IP responde 429 | automated | integration | high | security | `packages/auth/config/test/rate-limit.test.ts::the rate limit of a password reset, in production > with ipAddressHeaders, each client IP gets its own bucket` |
| AUTH-FORGOT-08 | O 429 do pedido aparece com a mensagem pt-BR | automated | unit | normal | regression | `packages/auth/actions/test/request-password-reset.test.ts::requestPasswordReset > the rate limiter (429, no code) resolves with the pt-BR message, not the English one` |

## Lacunas

- AUTH-FORGOT-02 depende dos `labels` neutros que a página passa ao bloco (`apps/web/src/features/auth/pages/forgot-password-page.tsx`). O texto padrão do `ForgotPassword6` ("Enviamos um link… para X") diz que a conta existe. Inferência: uma atualização do bloco pelo `@tc96/cli` que renomeie `sentTitle` ou `sentDescription` faria a página voltar ao texto padrão sem erro de tipo, porque `labels` é `Partial`. As duas provas pegam isso, porque comparam o texto exato. Decide: dono do repositório, se o texto neutro deve ser o padrão do bloco no tc96-ui.
- AUTH-FORGOT-05: o reenvio não tem contagem regressiva na página; só o limite do servidor (AUTH-FORGOT-07) segura repetições. Decide: dono do repositório.
