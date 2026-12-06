# Authentication · Criar conta

Origin: `.specs/features/AUTH-04-password-reset-and-verification-ui/spec.md` (AC-1, AC-3); `AGENTS.md`, seção Auth, o parágrafo da web; `apps/web/README.md`, seção Páginas de auth (`/sign-up`); issue #80, jornadas 1 e 3. Os limites da senha (8 e 128) são os padrões do Better Auth, fixados em `packages/auth/schemas/src/validators/credentials.ts:6`. A verificação do e-mail que o cadastro dispara é AUTH-VERIFY.

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-SIGNUP-01 | Um e-mail novo cria a conta | #80 jornada 1 | automated | integration | critical | regression | `apps/api/test/auth.test.ts::/api/auth/* > signs up a users row and answers a session cookie` |
| AUTH-SIGNUP-02 | Com verificação exigida, o cadastro mostra a tela "Confirme seu e-mail" | AUTH-04 AC-3 | automated | integration | critical | regression | `apps/web/test/auth-pages.test.tsx::the sign-up page > verification required: shows the check-email screen and never navigates` |
| AUTH-SIGNUP-03 | Um cadastro que espera a verificação nunca navega | AUTH-04 AC-3 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/sign-up.e2e.ts::a sign-up that waits for verification never navigates` |
| AUTH-SIGNUP-04 | Um cadastro que abre sessão leva à home do admin uma única vez | AUTH-04 AC-3 | automated | integration | high | regression | `apps/web/test/auth-pages.test.tsx::the sign-up page > a session opened on sign-up goes to the admin home, once` |
| AUTH-SIGNUP-06 | Uma senha com menos de 8 caracteres é recusada antes de chegar ao api | AUTH-04 AC-4 | automated | integration | high | regression | `apps/web/test/auth-field-errors.test.ts::the field errors of the auth blocks > a new password shorter than the minimum fails on sign-up and on reset` |
| AUTH-SIGNUP-07 | A senha aceita vai de 8 a 128 caracteres, com os dois limites inclusos | AUTH-04 AC-4 | automated | unit | high | regression | `packages/auth/schemas/test/validators.test.ts::validatePassword > accepts a password of exactly %p characters` |
| AUTH-SIGNUP-08 | Um nome só de espaços é recusado com "Informe seu nome." | AUTH-04 AC-4 | automated | unit | normal | regression | `packages/auth/schemas/test/validators.test.ts::validateName > refuses %p with the name message` |
| AUTH-SIGNUP-09 | Uma resposta de sucesso sem token nem `null` nunca vira sucesso | AUTH-04 AC-1 | automated | unit | high | security | `packages/auth/actions/test/sign-up-with-email.test.ts::signUpWithEmail > a success body without a string or null token fails closed with the fallback, never ok` |
| AUTH-SIGNUP-10 | Sem conexão, o cadastro mostra a mensagem de rede sem navegar | AUTH-04 AC-2 | automated | integration | normal | regression | `packages/auth/hooks/test/use-sign-up-form.test.tsx::useSignUpForm > no connection (the client call rejects) calls only onError, with the network message` |
| AUTH-SIGNUP-11 | A 4ª tentativa de cadastro em 10 s do mesmo IP responde 429 com a mensagem pt-BR | proposed | automated | integration | normal | security | |
| AUTH-SIGNUP-12 | Um visitante com sessão que abre `/sign-up` vai ao admin sem ver o formulário | #80 jornada 3 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/signed-in-redirect.e2e.ts::a signed-in visitor opening /sign-up goes to the admin, and the form never shows` |
| AUTH-SIGNUP-13 | Um e-mail que já tem conta recebe no cadastro a mesma resposta de um e-mail novo | decisão do dono, 2026-12-06 | automated | integration | critical | security | `apps/api/test/compose-auth.test.ts::composeAuth > in production, an email that has an account signs up with the same answer as a new one` |
| AUTH-SIGNUP-14 | Um cadastro recusado nunca marca o campo de e-mail | decisão do dono, 2026-12-06 | automated | integration | high | security | `apps/web/test/auth-pages.test.tsx::the sign-up page > a refused sign-up shows the alert and never marks the email field, so it never tells an email has an account` |

## Lacunas

- AUTH-SIGNUP-11: sem prova nem critério. É a mesma regra padrão de AUTH-SIGNIN-11 (`/sign-up`: 3 por 10 s), e a prova seria o mesmo processo de `packages/auth/config/test/rate-limit-process.ts` com um endpoint `sign-up`. Decide: dono do repositório.
- AUTH-SIGNUP-13 depende do sender de verificação: sem ele, o Better Auth responde 422 a um e-mail que já tem conta (`node_modules/better-auth/dist/api/routes/sign-up.mjs:155`). A api só sobe em produção com provedor (AUTH-ABUSE-11), então esse caminho não existe fora do `createAuth` sem senders (AUTH-VERIFY-06).

## Aposentados

- AUTH-SIGNUP-05: "Um e-mail já cadastrado aparece como erro no campo de e-mail". Aposentado em 2026-12-06: o cadastro passou a responder de forma neutra (decisão do dono), e AUTH-SIGNUP-13 e AUTH-SIGNUP-14 tomam o lugar.
