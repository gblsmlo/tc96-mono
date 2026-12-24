# Authentication · Verificar o e-mail

O link vale 1 h: é o padrão do Better Auth 1.7.14 (`node_modules/better-auth/dist/api/routes/email-verification.mjs:14`, `expiresIn = 3600`), que o `createAuth` não sobrescreve (`packages/auth/config/src/create-auth.ts:135`).

| ID | Scenario | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| AUTH-VERIFY-01 | O cadastro entrega um link de verificação ao sender | automated | integration | critical | regression | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > sign-up hands a link to the sender, and the email signs in only once the link is opened` |
| AUTH-VERIFY-02 | Antes de abrir o link, o login é recusado | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > sign-up hands a link to the sender, and the email signs in only once the link is opened` |
| AUTH-VERIFY-03 | Abrir o link verifica o e-mail com a sessão aberta no admin | automated | e2e | high | regression | `apps/playwright/src/auth/sign-up.e2e.ts::a new email creates the account, waits on "confirme seu e-mail", verifies it through the emailed link, lands on the onboarding screen, and sees the tasks once it names its organization` |
| AUTH-VERIFY-04 | Um link adulterado não verifica o e-mail | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > a tampered link verifies nothing` |
| AUTH-VERIFY-05 | Nenhum código do repositório marca um e-mail como verificado fora da allowlist | automated | unit | critical | security | `packages/tooling/package-checks/test/no-verified-bypass.test.ts::no emailVerified bypass > no src/** nor migration of the repository marks an email verified outside the allowlist` |
| AUTH-VERIFY-06 | Sem sender de verificação, o cadastro entra na hora, sem verificar | automated | integration | normal | regression | `packages/auth/config/test/email.test.ts::without senders > sign-up signs in at once, unverified, and a password reset is refused` |
| AUTH-VERIFY-07 | Um link de verificação com mais de 1 h é recusado | automated | integration | high | security | `packages/auth/config/test/email.test.ts::link and invitation lifetimes > a verification link works one second before its hour ends, and verifies nothing one second after` |
| AUTH-VERIFY-08 | O 4º reenvio de verificação em 60 s do mesmo IP responde 429 | automated | integration | normal, proposed | security | |
| AUTH-VERIFY-09 | Abrir o link pela api abre a sessão: o `GET /me` responde 200 com a conta | automated | integration | critical | regression | `apps/api/test/sign-up.test.ts::POST /api/auth/sign-up/email: the email confirmation > opening the emailed link signs the user in: GET /me answers 200 with the account` |
| AUTH-VERIFY-10 | Antes de abrir o link, o login pela api responde 403 `EMAIL_NOT_VERIFIED`, sem cookie | automated | integration | critical | security | `apps/api/test/sign-in.test.ts::POST /api/auth/sign-in/email: valid credentials > an email not yet confirmed is refused with 403 EMAIL_NOT_VERIFIED and no cookie` |

## Lacunas

- AUTH-VERIFY-03: a jornada inteira é provada em e2e; o login automático ao abrir o link também é provado em integração por AUTH-VERIFY-09.
- AUTH-VERIFY-08: sem prova nem critério. A regra padrão do Better Auth cobre `/send-verification-email` (3 por 60 s, `node_modules/better-auth/dist/api/rate-limiter/index.mjs:313`), mas a web não tem tela de reenvio. Decide: dono do repositório, junto com a tela.
