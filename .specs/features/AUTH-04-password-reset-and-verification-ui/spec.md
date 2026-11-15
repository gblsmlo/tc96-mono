---
feature: auth-04-password-reset-and-verification-ui
adr: ADR-0003
source: issue #71 (plano do dono, PR B "cliente (família)")
depends: AUTH-03-email-delivery (PR A de #71, os senders no servidor)
status: Draft
---

# AUTH-04 · Redefinição de senha e verificação de e-mail no cliente da família

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ 640f544, ou em `node_modules/better-auth` 1.7.14); **Decidido** = escolhido pelo dono na issue #71; **Proposto** = decidido neste PR, aberto à revisão.

### Resumo

O PR A de #71 (AUTH-03) injeta os senders de e-mail em `createAuth`: com `sendVerificationEmail`, o Better Auth passa a exigir e-mail verificado (`requireEmailVerification: true`) e o cadastro deixa de abrir sessão; com `sendResetPassword`, as rotas de redefinição de senha passam a funcionar. Este PR dá ao lado cliente da família (`actions`, `hooks`, `forms`) o que falta para usar os dois: `signUpWithEmail` diz se o cadastro ficou esperando a verificação, `SignUpForm` ganha `onVerificationRequired`, e há ações, hooks e formulários para pedir o link de redefinição e para definir a nova senha. As páginas da web ficam para o PR C.

### Objetivos e não objetivos

- **Objetivos:**
  1. `signUpWithEmail` resolve `{ ok: true, verificationRequired }` (**Decidido**), lido da resposta do Better Auth, não de uma opção que o cliente não conhece.
  2. Ações `requestPasswordReset` e `resetPassword`, com mensagens pt-BR (**Decidido**).
  3. Hooks `useRequestPasswordResetForm` e `useResetPasswordForm` (**Decidido**).
  4. Formulários `RequestPasswordResetForm` e `ResetPasswordForm`; `SignUpForm` ganha `onVerificationRequired` (**Decidido**).
  5. `entries.test.ts` e os READMEs atualizados (**Decidido**).
- **Não objetivos:**
  - As páginas `/forgot-password` e `/reset-password`, a tela "confira seu e-mail" e o `callbackURL` apontando para `PUBLIC_ADMIN_URL`: PR C.
  - Os senders, o log mailer e `requireEmailVerification`: PR A (AUTH-03).
  - Corrigir a navegação dupla depois do login ou cadastro (#93). Este PR não a piora: o ramo da verificação nunca chama `onSuccess`.
  - Reenviar o e-mail de verificação (`sendVerificationEmail` do cliente) e a UI de aceite de convite no admin.

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| `POST /sign-up/email`: `{ token, user }`, com `token: null` quando não abre sessão | Better Auth 1.7.14 | **Fato:** `node_modules/better-auth/dist/api/routes/sign-up.mjs:251-264` (`shouldSkipAutoSignIn`); a resposta genérica a um e-mail já cadastrado também tem `token: null` (`:155-190`) |
| `POST /request-password-reset` (`{ email, redirectTo? }`) e `POST /reset-password` (`{ newPassword, token? }`) | Better Auth 1.7.14 | **Fato:** `node_modules/better-auth/dist/api/routes/password.mjs:20-166`; no cliente, `client.requestPasswordReset` e `client.resetPassword` (não existe `forgetPassword` no núcleo do 1.7.14) |
| Códigos `INVALID_TOKEN`, `TOKEN_EXPIRED`, `EMAIL_NOT_VERIFIED`, `USER_NOT_FOUND`, `RESET_PASSWORD_DISABLED` | Better Auth 1.7.14 | **Fato:** `node_modules/@better-auth/core/dist/error/codes.mjs`; `RESET_PASSWORD_DISABLED` em `password.mjs:51-57` |
| Checagem de origem: `INVALID_ORIGIN`, `INVALID_CALLBACK_URL`, `INVALID_REDIRECT_URL` para uma página ou URL fora de `trustedOrigins` | Better Auth 1.7.14 | **Fato:** `node_modules/@better-auth/core/dist/error/codes.mjs`; `originCheck` em `password.mjs:49` |
| Falha de rede: o better-fetch rejeita quando o `fetch` rejeita | `@better-fetch/fetch` | **Fato:** coberto em `packages/auth/actions/test/auth-client.test.ts` com um `customFetchImpl` que lança |
| Rate limit: 429 sem `code`, 3 chamadas por 60 s em `/request-password-reset`, 3 por 10 s em `/sign-in` e `/sign-up` | Better Auth 1.7.14 | **Fato:** `node_modules/better-auth/dist/api/rate-limiter/index.mjs:65` e `:305-319` |
| `requireEmailVerification`, `sendVerificationEmail`, `sendResetPassword` | `@tc96/auth-config` (AUTH-03) | plano do PR A em #71 |
| `emailSchema`, `passwordSchema` | `@tc96/auth-schemas/validators` | `packages/auth/schemas/src/validators/credentials.ts` |

### Fornece

- **Contrato `verificationRequired` (Decidido; regra Proposta):** `signUpWithEmail(client, input, { callbackURL? })` resolve `SignUpResult = { ok: true; verificationRequired: boolean } | falha de AuthResult`. Numa resposta de sucesso: `data.token` string é sessão (`verificationRequired: false`); `data.token === null` é usuário criado sem sessão (`true`). Com o servidor do AUTH-03 isso vale para todo cadastro; sem `requireEmailVerification` (e sem `autoSignIn: false`) o token vem preenchido. Qualquer outro corpo de sucesso (`null`, `{}`, vazio, token de outro tipo) falha fechado: `{ ok: false, message: 'Não foi possível criar a conta.' }`, nunca sessão (revisão do PR #94). Só uma resposta sem `data` (um dublê antigo) conta como `false`, o comportamento de antes.
- **Ações (Decidido):** `requestPasswordReset(client, { email }, { redirectTo })` apara o e-mail e resolve `{ ok: true }` exista a conta ou não; `resetPassword(client, { token, password })` envia `{ newPassword, token }`. As duas resolvem `AuthResult` e nunca lançam.
- **Falha de rede (revisão do PR #94):** as cinco ações sobre o cliente (`signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`, `signOut`) envolvem a chamada em `reachClient` (interno): uma chamada que rejeita resolve `{ ok: false, message: NETWORK_ERROR_MESSAGE }` (`Sem conexão com o servidor. Tente de novo.`), sem código. Assim nenhum submit termina numa rejeição sem callback nem toast.
- **`AuthClient` (Proposto):** ganha `requestPasswordReset` e `resetPassword`, e `signUp.email` aceita `callbackURL` e devolve `data.token`. O cliente de `better-auth/client` e `better-auth/react` satisfaz o tipo (`packages/auth/actions/test/auth-client.test.ts`); um dublê escrito à mão precisa das seis chamadas.
- **Mensagens (Proposto):** `AUTH_ERROR_MESSAGES` ganha `EMAIL_NOT_VERIFIED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `RESET_PASSWORD_DISABLED`, `USER_NOT_FOUND`, `INVALID_ORIGIN`, `INVALID_CALLBACK_URL` e `INVALID_REDIRECT_URL`; `NETWORK_ERROR_MESSAGE` é exportado; `authErrorMessage` devolve `Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.` para um 429 sem código conhecido (`AuthErrorLike` ganha `status`); `INVALID_TOKEN_CODE` é exportado; `authFeedback` ganha `signUp.verificationRequired` (texto neutro: `Se este e-mail puder ser usado, enviamos um link para confirmá-lo. Confira sua caixa de entrada.`, porque um e-mail já cadastrado recebe a mesma resposta e, sem `onExistingUserSignUp` no servidor, nenhum e-mail), `requestPasswordReset` e `resetPassword`.
- **Validadores (Proposto):** `resetTokenSchema` e o validador de campo `validateResetToken` em `src/validators/password-reset.ts` de `@tc96/auth-schemas`, que o `ResetPasswordForm` roda no `token` antes de chamar a api; os tipos `RequestPasswordResetInput` e `ResetPasswordInput` derivam de `SignUpInput` e de `resetTokenSchema`. Os corpos `requestPasswordResetInput` e `resetPasswordInput` saíram na revisão do PR #94: nada os usava em runtime.
- **Hooks (Decidido):** `useSignUpForm` aceita `onVerificationRequired` e `callbackURL`; `useRequestPasswordResetForm({ client, redirectTo, onSuccess, onError })`, valores `{ email }`; `useResetPasswordForm({ client, token, onSuccess, onError })`, valores `{ password }`.
- **Formulários (Decidido):** `SignUpForm` aceita `onVerificationRequired` e `callbackURL`; `RequestPasswordResetForm` (prop `redirectTo`) e `ResetPasswordForm` (prop `token`, que a página lê da URL; vazio, o submit falha como `INVALID_TOKEN` sem chamar a api), com os mesmos componentes injetados e `notifySuccess`. `AuthFormLabels` ganha `newPassword`, `requestPasswordReset` e `resetPassword`; `AuthFormsUi.FieldError` aceita `id`.
- **Invariantes:**
  - Por submit do cadastro, roda exatamente um entre `onSuccess`, `onVerificationRequired` e `onError`, também sem conexão. Com `verificationRequired`, `onSuccess` nunca roda, mesmo sem `onVerificationRequired`: a página não navega para onde precisa de sessão.
  - O toast `authFeedback.signUp.verificationRequired` não obedece a `notifySuccess`, porque esse ramo não navega e a página continua para mostrá-lo.
  - O sucesso de `requestPasswordReset` não diz se a conta existe, nem no toast.
  - Nos dois formulários novos, o erro de um campo tem `id` e o input aponta `aria-describedby` e `aria-invalid` para ele enquanto o erro existe.
- **Erros:** link expirado, desconhecido ou já usado: `{ ok: false, code: 'INVALID_TOKEN', message: 'Este link é inválido ou expirou. Peça um novo.' }`; servidor sem sender de reset: `RESET_PASSWORD_DISABLED`; origem ou URL não confiável: `INVALID_ORIGIN`, `INVALID_CALLBACK_URL`, `INVALID_REDIRECT_URL`; rate limit: a mensagem de 429 (`Aguarde alguns instantes`, sem duração, porque as janelas vão de 10 s a 60 s); sem conexão: `NETWORK_ERROR_MESSAGE`.

### Critérios de aceitação

- AC-1: `signUpWithEmail` resolve `verificationRequired: true` para `token: null`, `false` para um token string, e `{ ok: false }` para um corpo de sucesso sem nenhum dos dois (`null`, `{}`, vazio), num dublê e no cliente real do Better Auth.
- AC-2: `requestPasswordReset` e `resetPassword` chamam `POST /request-password-reset` e `POST /reset-password` com os corpos do Better Auth 1.7.14, e cada falha (`INVALID_TOKEN`, `RESET_PASSWORD_DISABLED`, `INVALID_REDIRECT_URL`, 429, código desconhecido, erro vazio) resolve com a mensagem pt-BR. Nenhuma ação sobre o cliente lança: com um `customFetchImpl` que lança, `signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword` e `signOut` resolvem `{ ok: false, message: 'Sem conexão com o servidor. Tente de novo.' }`.
- AC-3: `useSignUpForm` e `SignUpForm` chamam `onVerificationRequired` e nunca `onSuccess` quando a verificação é exigida, com e sem `onVerificationRequired`, e o contrário quando há sessão.
- AC-4: os hooks e formulários novos cobrem sucesso, cada falha com a mensagem pt-BR, o estado de carregamento e, no reset, o token expirado ou usado; sob StrictMode (ADR-0009), com clientes falsos.
- AC-5: os formulários novos têm label, e o erro de cada campo está ligado ao input por `aria-describedby`.
- AC-6: `entries.test.ts` de `schemas`, `actions`, `hooks` e `forms` fixam os exports novos; os READMEs descrevem o contrato; `bun run check` verde.

### Alternativas consideradas

- **`verificationRequired` a partir de uma opção do cliente** (o app passa `requireEmailVerification` também para o cliente): perdeu porque duplica uma configuração do servidor que o cliente não tem como verificar; a resposta do Better Auth já diz se a sessão foi aberta.
- **`verificationRequired` como `!data.token`** (qualquer ausência de token): perdeu para `=== null` porque um dublê sem `data` passaria a pedir verificação; `null` é o valor que o Better Auth manda de propósito.
- **Tratar como sessão qualquer sucesso sem `token: null`** (a primeira versão deste PR): perdeu na revisão do PR #94 porque falhava aberto num 200 com corpo vazio ou `null`; agora só um token string é sessão.
- **Tipos de cliente estreitos por ação** (`PasswordResetClient`), para não aumentar `AuthClient`: perdeu porque os formulários recebem um único `client` e o README já define `AuthClient` como "a parte do cliente que as ações usam"; o custo é um dublê escrito à mão precisar das duas chamadas novas.
- **Um campo de confirmação da nova senha**: ficou de fora, como no cadastro, que também não tem; o `PasswordInput` injetado mostra a senha.
