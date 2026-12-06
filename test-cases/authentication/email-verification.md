# Authentication · Verificar o e-mail

Origin: `.specs/features/AUTH-03-email-delivery/spec.md` (AC-2, AC-5); issue #80, jornada 1. O link vale 1 h: é o padrão do Better Auth 1.7.14 (`node_modules/better-auth/dist/api/routes/email-verification.mjs:14`, `expiresIn = 3600`), que o `createAuth` não sobrescreve (`packages/auth/config/src/create-auth.ts:135`).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-VERIFY-01 | O cadastro entrega um link de verificação ao sender | AUTH-03 AC-2 | automated | integration | critical | regression | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > sign-up hands a link to the sender, and the email signs in only once the link is opened` |
| AUTH-VERIFY-02 | Antes de abrir o link, o login é recusado | AUTH-03 AC-2 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > sign-up hands a link to the sender, and the email signs in only once the link is opened` |
| AUTH-VERIFY-03 | Abrir o link verifica o e-mail com a sessão aberta no admin | AUTH-03 AC-2, #80 jornada 1 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/sign-up.e2e.ts::a new email creates the account, waits on "confirme seu e-mail", verifies it through the emailed link, lands on the admin without permission, and sees the users once it owns an organization` |
| AUTH-VERIFY-04 | Um link adulterado não verifica o e-mail | AUTH-03 AC-2 | automated | integration | critical | security | `packages/auth/config/test/email.test.ts::with sendVerificationEmail > a tampered link verifies nothing` |
| AUTH-VERIFY-05 | Nenhum código do repositório marca um e-mail como verificado fora da allowlist | AUTH-03 AC-5 | automated | unit | critical | security | `apps/api/test/no-verified-bypass.test.ts::no emailVerified bypass > no src/** nor migration of the repository marks an email verified outside the allowlist` |
| AUTH-VERIFY-06 | Sem sender de verificação, o cadastro entra na hora, sem verificar | AUTH-03 AC-1 | automated | integration | normal | regression | `packages/auth/config/test/email.test.ts::without senders > sign-up signs in at once, unverified, and a password reset is refused` |
| AUTH-VERIFY-07 | Um link de verificação com mais de 1 h é recusado | decisão do dono, 2026-12-06 | automated | integration | high | security | `packages/auth/config/test/email.test.ts::link and invitation lifetimes > a verification link works one second before its hour ends, and verifies nothing one second after` |
| AUTH-VERIFY-08 | O 4º reenvio de verificação em 60 s do mesmo IP responde 429 | proposed | automated | integration | normal | security | |

## Lacunas

- AUTH-VERIFY-03: provado só em e2e, junto da jornada de cadastro inteira. Inferência: um teste de integração em `packages/auth/config/test/email.test.ts` que abre o link e lê a sessão provaria o login automático (`autoSignInAfterVerification`) mais barato, porque o teste já tem o sender falso e o link. Decide: dono do repositório.- AUTH-VERIFY-08: sem prova nem critério. A regra padrão do Better Auth cobre `/send-verification-email` (3 por 60 s, `node_modules/better-auth/dist/api/rate-limiter/index.mjs:313`), mas a web não tem tela de reenvio. Decide: dono do repositório, junto com a tela.
