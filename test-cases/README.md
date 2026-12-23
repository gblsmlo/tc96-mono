# Casos de teste

O que precisa ser verdade, por capacidade: área → feature → cenário. Cada cenário tem um ID estável (`<AREA>-<FEATURE>-NN`), o tipo, a camada, a prioridade, as tags e a prova (o teste que falha se o cenário for falso). Uma prova vazia é uma lacuna e aparece em `## Lacunas` do arquivo. Um ID nunca é renumerado nem reusado: um cenário removido vai para `## Aposentados`.

Onde mora cada teste e por quê está em [`docs/guidelines/testing.md`](../docs/guidelines/testing.md). Este diretório não roda nada: ele diz o que cada teste prova.

```
test-cases/
  authentication/
    admin-session.md      AUTH-SESSION: a guarda das rotas privadas do admin
    return-to.md          AUTH-RETURN: a página pedida, guardada e devolvida depois do login
    session.md            AUTH-SESS: o cookie da sessão, os 30 dias, a renovação, o GET /me e o sign-out
    sign-in.md            AUTH-SIGNIN: entrar pela web
    sign-up.md            AUTH-SIGNUP: criar conta
    email-verification.md AUTH-VERIFY: verificar o e-mail
    forgot-password.md    AUTH-FORGOT: pedir o link de redefinição
    reset-password.md     AUTH-RESET: definir a senha nova com o link
    invitation.md         AUTH-INVITE: convite para uma organização, a tela do admin e a página de aceite da web
    abuse.md              AUTH-ABUSE: limite de tentativas, token fora da telemetria, e-mail em produção
    cross-origin.md       AUTH-ORIGIN: o CORS só para a web e o admin, e a mudança de outra origem recusada
  authorization/
    admin-permissions.md  AUTHZ-DENY: o 403 como estado da tela, nunca como redirect
    tenant-isolation.md   AUTHZ-TENANT: a role do banco que a RLS vale e o filtro de members e invitations
    platform-admin.md     AUTHZ-PLATFORM: o admin da plataforma lista e bane pessoas, e ninguém personifica
  organization/
    onboarding.md         ORG-ONBOARD: a primeira organização, pela tela de onboarding
    switch.md             ORG-SWITCH: a organização ativa e a troca no admin
    members.md            ORG-MEMBERS: os membros, o papel, trocar e remover
    workspaces.md         ORG-TEAMS: os workspaces da organização e os membros de cada um
  desktop/
    window.md             DESKTOP-WINDOW: a janela com o admin, os links e a sessão no app de computador
  navigation/
    route-errors.md       NAV-ERROR: o error boundary das rotas e o não encontrado
    page-layout.md        NAV-LAYOUT: o nome do layout de página
  tasks/
    admin-tasks.md        TASKS-ADMIN: a lista, a task, a criação e o concluir no admin
    mobile-tasks.md       TASKS-MOBILE: a sessão nos pedidos e a lista no app de celular
  users/
    admin-users.md        USERS-ADMIN: a lista, o membro e o salvar do nome no admin
```

## As camadas

Onde cada teste mora, o que a camada `unit`, `integration` e `e2e` prova, e por que a integração do admin não clica: [`docs/guidelines/testing.md`](../docs/guidelines/testing.md), seções 1 e 4.

## Tags

- `smoke`: a lista curta, no máximo dez cenários `critical`, que prova que o admin abre, exige sessão e separa as organizações. No Playwright é `{ tag: '@smoke' }`.
- `regression`: a área inteira. É montada pela pasta, sem tag por caso.
- `security`: isolamento, escalada de papel, redirect aberto, cache de sessão.
- `proposed`: um cenário tirado do código, ainda sem critério escrito.

## Rodar só o que mudou

A forma do filtro, o que cada mudança pede e o que um escopo não substitui estão em [`docs/guidelines/testing.md`](../docs/guidelines/testing.md), seção 8. Abaixo, os arquivos de cada área deste catálogo.

| Camada | Comando, da raiz do workspace | Escopo inteiro |
| --- | --- | --- |
| `unit` e `integration` do admin | `bun test ./test/session.test.ts` (um arquivo) | `bun run --filter '@tc96/admin' test` |
| `integration` da api | `bun test ./test/users.test.ts` | `bun run --filter '@tc96/api' test` |
| `e2e` de uma capacidade | `bun run test:e2e:scope tasks` (da raiz; imprime os indicadores) ou `bun --bun --env-file=.env playwright test src/tasks/` (em `apps/playwright`) | `bun run test:e2e` |
| `e2e` por tag | `bun --bun --env-file=.env playwright test --grep @smoke` | |
| Listar sem rodar | `bun --bun --env-file=.env playwright test --list src/tasks/` | |
| Tasks no admin | `bun test ./test/tasks.test.ts ./test/tasks-lib.test.ts ./test/pages.test.tsx` (em `apps/admin`) | `bun run --filter '@tc96/admin' test` |
| Users no admin | `bun test ./test/users.test.ts ./test/users-lib.test.ts ./test/user-edit-form.test.tsx ./test/pages.test.tsx` (em `apps/admin`) | `bun run --filter '@tc96/admin' test` |
| Organização no admin | `bun test ./test/organization.test.ts ./test/organization-pages.test.tsx` (em `apps/admin`) | `bun run --filter '@tc96/admin' test` |
| Workspaces e plataforma no admin | `bun test ./test/workspaces.test.ts ./test/platform.test.ts ./test/workspaces-pages.test.tsx` (em `apps/admin`) | `bun run --filter '@tc96/admin' test` |
| Auth no admin | `bun test ./test/session.test.ts ./test/sign-out.test.ts ./test/return-to.test.ts ./test/auth-request.test.ts ./test/leave-for-home.test.ts` (em `apps/admin`) | `bun run --filter '@tc96/admin' test` |

