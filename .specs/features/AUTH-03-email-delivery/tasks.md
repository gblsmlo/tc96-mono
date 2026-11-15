---
source: .specs/features/AUTH-03-email-delivery/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: Draft
---

# AUTH-03 · Tarefas: senders de e-mail injetados no `createAuth` (parte A, servidor)

As partes B (cliente da família) e C (web) da issue #71 têm as próprias tarefas. Esta fecha com `bun run check` verde e o PR da parte A.

### Fase 1 · A família

- [x] T1 [AC-1] Aceitar `sendVerificationEmail`, `sendResetPassword` e `sendInvitationEmail` em `AuthOptions` e ligá-los no Better Auth e no plugin de organização, com `requireEmailVerificationOnInvitation: true` — `packages/auth/config/src/create-auth.ts`
  - Depends on: none
  - Done when: `tsc --noEmit` passa e `options.organization` ainda vence os padrões.

- [x] T2 [AC-1, AC-2, AC-3, AC-4] Testar com um sender falso a verificação, o reset, o convite e o comportamento sem senders — `packages/auth/config/test/email.test.ts`
  - Depends on: T1
  - Done when: os casos dos AC-2 a AC-4 e o "sem senders" passam.

- [x] T3 [AC-1] Documentar os senders, o que cada um liga e que sem eles os convites ficam inutilizáveis — `packages/auth/config/README.md`
  - Depends on: T1

### Fase 2 · A api

- [x] T4 [AC-6] Escrever o log mailer e o `devMailer`, ligar no `index.ts` por `NODE_ENV` (pelo `createEnv`) e testar que em produção nenhum link de reset chega ao log — `apps/api/src/utils/mail/log-mailer.ts`, `src/env.ts`, `src/index.ts`, `test/mail.test.ts`
  - Depends on: T1
  - Done when: o teste prova o log fora de produção, o aviso e a recusa em produção, e nenhum `reset-password/` em log nem token criado.

- [x] T5 [P] [AC-5] Varrer os `src/**` do repositório atrás de `emailVerified: true`, com a allowlist das seeds e o motivo — `apps/api/test/no-verified-bypass.test.ts`
  - Depends on: none

- [x] T6 [AC-6] Mostrar no README da api o mailer de desenvolvimento e um provedor ligado só no `index.ts` — `apps/api/README.md`
  - Depends on: T4

### Fase 3 · O e2e

- [x] T7 [AC-7] Ler os links do outbox do log mailer no e2e e ligar a jornada 7; ajustar as jornadas que contavam com a sessão do sign-up — `packages/tooling/e2e/src/**`, `README.md`
  - Depends on: T4, a #91 em main (o `createOrganization` do e2e e os papéis de `@tc96/auth-schemas/access`)
  - Done when: `bun run test:e2e` passa com a jornada 7 sem `fixme`.

- [x] T8 [AC-8] Rodar `bun run check` — raiz
  - Depends on: T2, T4, T5, T7
  - Done when: `format:check`, `typecheck`, `test` e `test:tooling` terminam com código zero.

### Fase 4 · Revisão do PR #95

- [x] T9 [AC-9] Redigir o token do caminho do link de reset no span e no log de requisição — `packages/infra/observability/src/redact.ts`, `otel.ts`, `context.ts`, `trace.ts`, `test/observability.test.ts`, `apps/api/test/compose-auth.test.ts`
  - Depends on: none

- [x] T10 [AC-10] Aceitar `ipAddressHeaders` no `createAuth`, ler `AUTH_IP_ADDRESS_HEADERS` na api e avisar no boot de produção sem ela — `packages/auth/config/src/create-auth.ts`, `test/rate-limit.test.ts`, `test/rate-limit-process.ts`, `apps/api/src/auth-options.ts`, READMEs
  - Depends on: none

- [x] T11 [AC-5] Fortalecer a varredura de `emailVerified` (`!!x`, `Boolean(…)`, abreviada, multilinha, padrão da coluna, migrations) e dizer no comentário o que ela não pega — `apps/api/test/no-verified-bypass.test.ts`
  - Depends on: none

- [x] T12 [AC-11] Extrair a composição do `src/index.ts` para `composeAuth`, testada, com o aviso de `MAIL_OUTBOX_FILE` em produção — `apps/api/src/auth-options.ts`, `src/index.ts`, `test/compose-auth.test.ts`
  - Depends on: T10

- [x] T13 Depois do merge do PR da L3b (#96, `fix/users-patch-no-email`): mesclar `origin/main`, transformar a sonda da revisão num teste de regressão (o `PATCH` com e-mail responde 422) e atualizar a G3 e o "Blocked by" do PR — `apps/api/test/account-takeover.test.ts`, este spec
  - Depends on: a #96 em main
  - Done when: o teste refaz a cadeia (PATCH 422, e-mail igual, reset sem envio, login do atacante 401, dono de B entra) e passa.

### Fase 5 · Segunda revisão do PR #95

- [x] T14 [AC-9] Redigir tudo depois do segmento secreto no caminho decodificado (`//`, `%2F`, `;x=1/`), com os casos fixados — `packages/infra/observability/src/redact.ts`, `test/observability.test.ts`, `apps/api/test/compose-auth.test.ts` (atributos do span)
  - Depends on: T9

- [x] T15 [AC-12] Passar `rateLimitEnabled` pelo `composeAuth` a partir do `NODE_ENV` da api e definir `ENV NODE_ENV=production` no `apps/api/Dockerfile` — `packages/auth/config/src/create-auth.ts`, `apps/api/src/auth-options.ts`, `apps/api/test/rate-limit-unset-process.ts`
  - Depends on: T12

- [x] T16 [AC-5] Varredura de `emailVerified`: `$defaultFn`, `.default` em outra linha, `sql\`true\``, `!0`, chaves computadas e entre aspas, `?? true`, `|| true`, e no SQL `'true'`, `(true)`, `'t'`, `NOT false` e a tupla; sem acusar `.omit`/`.pick`, desestruturação aninhada, o `DEFAULT true` de outra coluna nem um `WHERE` — `apps/api/test/no-verified-bypass.test.ts`
  - Depends on: T11
