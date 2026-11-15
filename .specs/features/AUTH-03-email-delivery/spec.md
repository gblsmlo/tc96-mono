---
feature: auth-03-email-delivery
adr: ADR-0003
source: issue #71 (auditoria de auth de 2026-11-14, comparação com o lemind) e o plano de implementação do dono na issue
status: Draft
---

# AUTH-03 · Senders de e-mail injetados no `createAuth`

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, em `origin/main` @ 094572a, better-auth 1.7.14); **Decidido** = escolhido no plano da issue #71 ou no PR que entrega a parte A.

### Resumo

O `createAuth` não manda e-mail: não há `emailVerification`, `sendResetPassword` nem `sendInvitationEmail` (**Fato:** `packages/auth/config/src/create-auth.ts`, `emailAndPassword: { enabled: true }`). Como os ids são seriais, o plugin de organização exige e-mail verificado para listar, aceitar ou recusar um convite (**Fato:** `node_modules/better-auth/dist/plugins/organization/routes/crud-invites.mjs:29-35`, `:276`, `:389`, `:598`), e ninguém consegue verificar: um convite é criado e nunca aceito. Também não há reset de senha.

O `createAuth` passa a receber três senders, funções simples que o app injeta, como injeta `db` e `schema`. A família não importa provedor de e-mail. A entrega é em três PRs: A (servidor: `@tc96/auth-config` e `@tc96/api`), B (cliente da família: `actions`, `hooks`, `forms`) e C (páginas da web).

### Objetivos e não objetivos

- **Objetivos (parte A):**
  1. `AuthOptions` aceita `sendVerificationEmail`, `sendResetPassword` e `sendInvitationEmail`.
  2. Com o sender de verificação, o e-mail precisa ser verificado antes do login (`requireEmailVerification`), o link vai no sign-up e entra ao ser aberto.
  3. Sem senders, o comportamento de hoje, e o README diz que os convites ficam inutilizáveis.
  4. A api injeta, fora de produção, um mailer que escreve os links no log; em produção sem provedor, nenhum sender e um aviso no boot. Link de reset nunca vai para log em produção.
  5. Nenhum `src/**` marca `emailVerified` à mão fora da allowlist (seeds).
  6. A jornada 7 da #80 (convite) passa no e2e.
- **Não objetivos:**
  - Um provedor de e-mail no template (o README mostra como ligar um no `apps/api/src/index.ts`).
  - Telas de reset, "confira seu e-mail" e o `callbackURL` da verificação (partes B e C).
  - A página de aceite de convite no admin (follow-up).

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| `emailVerification.sendVerificationEmail`, `sendOnSignUp`, `autoSignInAfterVerification` | better-auth 1.7.14 | `node_modules/@better-auth/core/dist/types/init-options.d.mts:626-686` |
| `emailAndPassword.requireEmailVerification`, `sendResetPassword`, `revokeSessionsOnPasswordReset` | better-auth 1.7.14 | `init-options.d.mts:712-790` |
| `sendInvitationEmail`, `requireEmailVerificationOnInvitation` | plugin de organização | `node_modules/better-auth/dist/plugins/organization/types.d.mts:190-241` |
| `logEvent`, `LogEvent` | `@tc96/observability` | `packages/infra/observability/src/logger.ts` |
| `logEnv.NODE_ENV` (padrão `production`) | `@tc96/env` | `packages/infra/env/src/index.ts` |

### Fornece

- **Shape (Decidido):** em `@tc96/auth-config`, os tipos `VerificationEmailSender`, `ResetPasswordEmailSender` (`(data: { user, url, token }, request?) => Promise<void>`, os do Better Auth) e `InvitationEmailSender` (o `sendInvitationEmail` do plugin: `{ id, role, email, organization, invitation, inviter }`), e as opções homônimas em `AuthOptions`.
- **Invariantes:**
  - com `sendVerificationEmail`: `emailVerification: { sendVerificationEmail, sendOnSignUp: true, autoSignInAfterVerification: true }` e `requireEmailVerification: true`; o sign-up não abre sessão e o login responde 403 `EMAIL_NOT_VERIFIED` até o link ser aberto;
  - com `sendResetPassword`: `emailAndPassword.sendResetPassword` e `revokeSessionsOnPasswordReset: true`; o token vale uma vez, por uma hora; um e-mail desconhecido recebe a mesma resposta e nada é enviado;
  - o plugin de organização recebe `requireEmailVerificationOnInvitation: true` (explícito) e o `sendInvitationEmail`, espalhados antes de `options.organization`, que vence;
  - sem senders, nada muda: o sign-up entra sem verificar, o reset responde 400 `RESET_PASSWORD_DISABLED`, e um convite é criado mas nunca aceito;
  - `sendOnSignIn` fica desligado e `onExistingUserSignUp` sem valor (**Decidido**, revisão do PR #95): um usuário não verificado cujo link expirou (1 h) recebe 403 `EMAIL_NOT_VERIFIED` no login, sem novo link, até as partes B e C chamarem `send-verification-email`; e um segundo sign-up com o mesmo e-mail não manda nada (o Better Auth responde como se tivesse criado, sem oráculo). O texto do toast da parte B (#94) já é neutro quanto a isso;
  - `ipAddressHeaders` (opcional) vira `advanced.ipAddress.ipAddressHeaders`: o cabeçalho com o IP do cliente que o proxy confiável define, chave do rate limit do Better Auth (só em produção). Sem IP, todos os clientes dividem um balde por caminho (3 pedidos por minuto em `request-password-reset` e `send-verification-email`): um script tira o reset de todo mundo.
- **Na api (Decidido):** `composeAuth(db, env, log, mail?)` de `apps/api/src/auth-options.ts` é a composição que o `src/index.ts` chama: `createAuth` com `authOptionsFrom(env)` e os senders (`mail`, o provedor, ou `devMailer`), `rateLimitEnabled: env.NODE_ENV === 'production'` (o rate limit segue o `NODE_ENV` da api, cujo padrão é `production`, e não a leitura do `process.env` que o Better Auth faz ao carregar; o `apps/api/Dockerfile` também define `ENV NODE_ENV=production`), e os avisos de boot de produção: `AUTH_IP_ADDRESS_HEADERS` sem valor (o balde único) e `MAIL_OUTBOX_FILE` com valor (ignorado). `AUTH_IP_ADDRESS_HEADERS` (separado por vírgula) vira `ipAddressHeaders`; só com o api atrás de um proxy confiável, nunca exposto direto (o cliente forjaria o cabeçalho). `devMailer(env, log)` de `apps/api/src/utils/mail/log-mailer.ts` devolve o log mailer quando `NODE_ENV` não é `production`, e `undefined` com um aviso em `warn` quando é; `createLogMailer` lança com `NODE_ENV=production`. `MAIL_OUTBOX_FILE` (opcional, só fora de produção) faz o log mailer também acrescentar uma linha JSON por mensagem (`{ kind, to, url, token }` ou `{ kind: 'invitation', to, invitationId, organizationId, role }`) a esse arquivo.

- **Observabilidade (Decidido, revisão do PR #95):** o link de reset é `GET /api/auth/reset-password/<token>`, a única rota do Better Auth 1.7.14 com segredo no caminho (`/callback/:id` leva o id do provedor). O `redactPath` do `@tc96/observability` troca, no caminho decodificado, tudo o que vem depois de `reset-password` (e de `verify-email` e `magic-link`, se um plugin ou o app puser token ali) por `/[redacted]`, qualquer que seja o separador (`//`, `%2F`, `;x=1/`), no nome do span, no `url.path` e na `route` do log de requisição. O link de verificação leva o token na query, que nenhum span nem log lê.

### Critérios de aceitação

- AC-1: `AuthOptions` aceita os três senders; sem eles, o `createAuth` se comporta como antes, e o README do `@tc96/auth-config` diz que os convites ficam inutilizáveis.
- AC-2: verificação, com um sender falso: o sign-up entrega um link; o login é recusado antes e aceito depois de abrir o link.
- AC-3: reset: o pedido entrega um token; a senha nova entra, a antiga falha; o token usado é recusado.
- AC-4: convite: criar um convite o entrega ao sender; um destinatário não verificado recebe 403 ao listar e ao aceitar; verificado, aceita e vira membro com o papel do convite.
- AC-5: um teste varre os `src/**` do repositório e as migrations (`packages/infra/database/drizzle/*.sql`) e falha em `emailVerified` marcado à mão fora da allowlist, cada entrada com um motivo (seeds): valor verdadeiro (`true`, `'true'`, `!0`, `!!x`, `Boolean(x)`, `` sql`true` ``, inclusive em outra linha), a propriedade abreviada `{ emailVerified }` fora de desestruturação, e o padrão `true` da coluna. O comentário do teste diz o que ele não pega.
- AC-6: a api injeta o log mailer fora de produção e nenhum sender em produção, com aviso no boot; um teste prova que nenhum link de reset chega ao log em produção. O README da api mostra um provedor ligado no `apps/api/src/index.ts` e em nenhum outro arquivo.
- AC-7: a jornada 7 da #80 passa.
- AC-8: `bun run check` verde.
- AC-9: nenhum span nem log de requisição leva o token de um link de reset (`packages/infra/observability/test/observability.test.ts`, `apps/api/test/compose-auth.test.ts`).
- AC-10: com `ipAddressHeaders`, dois IPs têm baldes de rate limit separados; sem ele, em produção, a api avisa no boot (`packages/auth/config/test/rate-limit.test.ts`, `apps/api/test/compose-auth.test.ts`).
- AC-11: o `composeAuth` injeta o log mailer fora de produção e nenhum sender em produção, e avisa quando `MAIL_OUTBOX_FILE` vem em produção (`apps/api/test/compose-auth.test.ts`).
- AC-12: com `NODE_ENV` sem valor, o rate limit do Better Auth fica ligado pela api (`apps/api/test/compose-auth.test.ts`, num processo à parte).

### Decisões de fronteira

- **Os senders são da api, não da família (Decidido, plano da #71):** a família não sabe qual provedor existe; o app compõe, como compõe `db` e `schema`.
- **O e2e lê os links de um arquivo, não de uma rota (Decidido, PR A):** o log mailer, com `MAIL_OUTBOX_FILE`, acrescenta cada mensagem ao arquivo que o `@tc96/e2e` passa à api que ele sobe. Nenhuma rota nova, nada escutando, nenhuma mudança no `type App` nem no inventário de rotas, e em produção o mailer nem é criado.
- **Um destinatário não verificado só tem sessão se ela é anterior ao sender de verificação:** com `requireEmailVerification`, o sign-up não abre sessão e o login é recusado, então o 403 do plugin ao listar e aceitar é a segunda linha. O teste do AC-4 abre essa sessão por uma instância sem senders no mesmo banco (uma conta que entrou antes de o app ter o sender).

### Alternativas consideradas

- **Rota de teste com as mensagens em memória** (`GET /__test/outbox`, montada só fora de produção): perdeu porque acrescenta uma rota condicional ao `createApiApp`, que o inventário de rotas e o `type App` precisariam conhecer, e uma superfície HTTP que um deploy com `NODE_ENV` errado exporia.
- **Ler o stdout da api pelo `webServer` do Playwright:** perdeu porque o Playwright só repassa a saída ao console, sem entregá-la aos testes, e uma api reaproveitada (`reuseExistingServer`) não teria a saída.
- **O e2e assinar o JWT de verificação com o segredo e2e:** perdeu porque reimplementa o formato interno do token do Better Auth.

### Lacunas

- G1: a página de aceite de convite no admin (o link do `sendInvitationEmail` de um provedor de verdade aponta para ela): follow-up da #71.
- G2: até as partes B (#94, o `SignUpForm` chama `onVerificationRequired` em vez de `onSuccess`) e C (a web passa esse callback e mostra "confira seu e-mail"), o sign-up da web com o log mailer não para numa tela de verificação: o `onSuccess` vai ao admin sem sessão, que devolve ao login (403 até abrir o link do log). A jornada 1 do e2e afirma esse caminho provisório (chega ao `/sign-in` da web, abre o link, segue ao admin); a parte C troca essa asserção pela tela "confira seu e-mail".
- G3 (resolvida): a lacuna L3b do AUTHZ-01 (`.specs/features/AUTHZ-01-access/spec.md`): um `admin` da organização A podia trocar, pelo `PATCH /users/:id`, o e-mail de quem é `owner` da organização B; com o reset de senha desta feature, isso virava tomada de conta. **Resolvida pela #96** (opção (b) do dono, em main @ d4f2b65): o `PATCH /users/:id` aceita só `name`, e um `email` responde 422. `apps/api/test/account-takeover.test.ts` refaz a cadeia da sonda da revisão com o `createAuth` real e senders falsos: o admin de A recebe 422 ao trocar o e-mail do dono de B, o e-mail não muda, o reset pedido para o endereço do atacante não chega ao sender, o login nesse endereço falha e o dono de B segue entrando, dono de B.
- G4 (follow-up): a troca de e-mail (`changeEmail` do Better Auth) fica desligada neste PR. Quando entrar, as regras: injetar `sendChangeEmailConfirmation`, que vai para o endereço **antigo**; nunca ligar `updateEmailWithoutVerification`; o link para o endereço novo reaproveita o `sendVerificationEmail`.
