# Authentication · Definir a senha nova

Origin: `.specs/features/AUTH-03-email-delivery/spec.md` (AC-3, AC-7); `.specs/features/AUTH-04-password-reset-and-verification-ui/spec.md` (AC-2, AC-4); `AGENTS.md`, seção Auth, o parágrafo da web; `apps/web/README.md`, seção Páginas de auth (`/reset-password`). A redefinição derruba as sessões do usuário (`revokeSessionsOnPasswordReset: true`, `packages/auth/config/src/create-auth.ts:132`). O link vale 1 h, o padrão do Better Auth 1.7.14 (`node_modules/better-auth/dist/api/routes/password.mjs:73`, `resetPasswordTokenExpiresIn || 3600`).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-RESET-01 | A senha nova entra depois da redefinição | AUTH-03 AC-3 | automated | integration | critical | regression | `packages/auth/config/test/email.test.ts::with sendResetPassword > the request hands a token to the sender; the new password signs in, the old one fails, the token works once` |
| AUTH-RESET-02 | A senha antiga deixa de entrar depois da redefinição | AUTH-03 AC-3 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendResetPassword > the request hands a token to the sender; the new password signs in, the old one fails, the token works once` |
| AUTH-RESET-03 | Um link já usado é recusado | AUTH-03 AC-3 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendResetPassword > the request hands a token to the sender; the new password signs in, the old one fails, the token works once` |
| AUTH-RESET-04 | Uma sessão aberta antes da redefinição deixa de valer | AUTH-03 AC-7 | automated | e2e | critical | security | `apps/playwright/src/e2e/auth/password-reset.e2e.ts::forgot password, reset through the emailed link, sign in with the new password; the old one fails` |
| AUTH-RESET-05 | A página tira o token da barra de endereço | AGENTS.md § Auth (web) | automated | integration | high | security | `apps/web/test/auth-pages.test.tsx::the reset password page > takes the token from the URL, drops it from the address bar, and goes to sign-in on success` |
| AUTH-RESET-06 | Nenhuma página de auth manda `Referer` | AGENTS.md § Auth (web) | automated | unit | high | security | `apps/web/test/web-hygiene.test.ts::web hygiene > every auth page sends no Referer, so neither a reset token nor any query leaves the page` |
| AUTH-RESET-07 | O HTML do build da página não tem formulário, então o token nunca chega a ele | AGENTS.md § Auth (web) | automated | integration | high | security | `apps/web/test/auth-pages.test.tsx::the reset password page > the HTML of the build holds no form, so the token never reaches it` |
| AUTH-RESET-08 | Sem token, a página diz que o link é inválido sem chamar o api | apps/web/README.md § `/reset-password` | automated | integration | high | regression | `apps/web/test/auth-pages.test.tsx::the reset password page > without a token says the link is invalid and never calls the api` |
| AUTH-RESET-09 | Um link que o api recusa mostra a mensagem pt-BR de link inválido | AUTH-04 AC-2 | automated | unit | high | regression | `packages/auth/actions/test/reset-password.test.ts::resetPassword > an expired or already used token resolves with INVALID_TOKEN and its pt-BR message` |
| AUTH-RESET-10 | Uma senha nova com menos de 8 caracteres é recusada antes de chegar ao api | AUTH-04 AC-4 | automated | integration | high | regression | `apps/web/test/auth-field-errors.test.ts::the field errors of the auth blocks > a new password shorter than the minimum fails on sign-up and on reset` |
| AUTH-RESET-11 | Um link com mais de 1 h é recusado | proposed | automated | integration | high | security | |

## Lacunas

- AUTH-RESET-04: provado só em e2e (`password-reset.e2e.ts:69`, `/me` responde 401 depois do reset). Inferência: o teste de `packages/auth/config/test/email.test.ts` já tem a sessão e o token, então provaria a regra em integração, rodando no gate. Decide: dono do repositório.
- AUTH-RESET-09: a prova é a tradução do código `INVALID_TOKEN` com um cliente falso; a recusa de verdade de um link usado é AUTH-RESET-03. Um link expirado de verdade não tem prova (AUTH-RESET-11).
- AUTH-RESET-11: sem prova nem critério. Precisa de um relógio controlado ou de mudar o `expiresAt` da linha em `verifications` no teste. Decide: dono do repositório.
