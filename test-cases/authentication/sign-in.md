# Authentication · Entrar

Origin: `AGENTS.md`, seção Auth, o parágrafo da web; `apps/web/README.md`, seção Páginas de auth; issue #80, jornadas 2, 3 e 8. O `?redirect=` ignorado no sign-in é AUTH-RETURN-11 e não se repete aqui. O limite de tentativas é a regra padrão do Better Auth 1.7.14 (`/sign-in`: 3 por 10 s, `node_modules/better-auth/dist/api/rate-limiter/index.mjs:306`), que o `createAuth` não sobrescreve (`packages/auth/config/src/create-auth.ts:126`).

| ID | Scenario | Origin | Type | Level | Priority | Tags | Proof |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-SIGNIN-01 | Credenciais válidas abrem a sessão na home do admin | #80 jornada 2 | automated | e2e | critical | smoke | `apps/playwright/src/e2e/auth/sign-in.e2e.ts::valid credentials land on the admin` |
| AUTH-SIGNIN-02 | Uma senha errada não abre sessão | #80 jornada 2 | automated | integration | critical | security | `apps/api/test/auth.test.ts::/api/auth/* > signs in, and refuses a wrong password with a 401` |
| AUTH-SIGNIN-03 | Depois de uma senha errada, a pessoa continua em `/sign-in` com o alerta de falha | #80 jornada 2 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/sign-in.e2e.ts::a wrong password shows the failure alert and stays on /sign-in, with no session` |
| AUTH-SIGNIN-04 | A mensagem de credencial recusada é a da família de auth, em pt-BR | AGENTS.md § Auth (web) | automated | integration | high | regression | `apps/web/test/auth-pages.test.tsx::the sign-in page > refused credentials show the message of the auth family and stay` |
| AUTH-SIGNIN-05 | O e-mail chega ao api sem os espaços das pontas | AGENTS.md § Auth (web) | automated | integration | normal | regression | `apps/web/test/auth-pages.test.tsx::the sign-in page > valid credentials sign in with the trimmed email and go to the admin home, ignoring any ?redirect=` |
| AUTH-SIGNIN-06 | Um e-mail que a validação da família recusa nunca chega ao api | AGENTS.md § Auth (web) | automated | integration | high | regression | `apps/web/test/auth-pages.test.tsx::the sign-in page > an email the native check accepts but the auth family refuses stays on the page and never call the api` |
| AUTH-SIGNIN-07 | Um login aceito navega para o admin uma única vez | AGENTS.md § Auth (web), #93 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/sign-in.e2e.ts::a successful sign-in navigates to the admin once` |
| AUTH-SIGNIN-08 | Um visitante com sessão que abre `/sign-in` vai ao admin sem ver o formulário | #80 jornada 3 | automated | e2e | high | regression | `apps/playwright/src/e2e/auth/signed-in-redirect.e2e.ts::a signed-in visitor opening /sign-in goes to the admin, and the form never shows` |
| AUTH-SIGNIN-09 | O HTML do build da página não tem formulário, então um envio antes da hidratação nunca põe a senha na URL | AGENTS.md § Auth (web) | automated | integration | high | security | `apps/web/test/auth-pages.test.tsx::the sign-in page > the HTML of the build holds the session status and no form` |
| AUTH-SIGNIN-10 | O login aceita uma senha de qualquer tamanho, sem a regra de 8 a 128 do cadastro | proposed | automated | unit | normal | regression | `packages/auth/schemas/test/validators.test.ts::signInInput > parses a trimmed e-mail and a password of any length` |
| AUTH-SIGNIN-11 | A 4ª tentativa de login em 10 s do mesmo IP responde 429 | decisão do dono, 2026-12-06 | automated | integration | high | security | `packages/auth/config/test/rate-limit.test.ts::the rate limit of a sign-in, in production > the fourth attempt within ten seconds from one IP answers 429, and another IP still signs in` |
| AUTH-SIGNIN-12 | O foco de teclado no link "Criar conta" fica visível em cores forçadas | #80 jornada 8 | automated | e2e | normal | a11y | `apps/playwright/src/e2e/auth/forced-colors.e2e.ts::tabbing to "Criar conta" in forced colors shows an outline` |

## Lacunas

- AUTH-SIGNIN-10: vem do código (`requiredPasswordSchema`, `packages/auth/schemas/src/validators/credentials.ts:12`), sem critério escrito. Decide: dono do repositório, se a regra vira critério.
- AUTH-SIGNIN-11: a prova cobre o 429; a mensagem pt-BR de um 429 é a mesma de qualquer rota (`packages/auth/actions/test/auth-messages.test.ts::authErrorMessage: the rate limiter > a 429 without a known code is the pt-BR rate-limit message, over the server message`). O fim da janela de 10 s não é provado.
