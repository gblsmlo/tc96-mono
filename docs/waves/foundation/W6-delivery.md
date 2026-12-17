# W6: nota de entrega

Branch `claude/wave-w6-organization-onboarding-9e1b81`, a partir de `origin/main` @ `e2b5995`. Prova a jornada 7 da #80 (convite) pelas telas. As duas decisões do dono estão na spec, com data.

## 1. Critérios

| ID | Onde está | Como foi conferido |
| --- | --- | --- |
| W6-AC1 | A guarda: `apps/admin/src/features/organization/lib/organization-state.ts:20` manda quem não tem organização a `/onboarding`, chamada em `apps/admin/src/routes/_authed/route.tsx:13` pelo `organizationGuard` (`apps/admin/src/features/organization/route/organization-guard.ts:10`). A tela: `apps/admin/src/routes/_authed/onboarding/index.tsx` e `createOrganization` em `apps/admin/src/features/organization/functions/organization.server.ts:44`. | Navegador: `apps/playwright/src/auth/sign-up.e2e.ts:40` (cadastro pela web, link de verificação, onboarding, tasks) e `apps/playwright/src/organization/onboarding.e2e.ts:20` (`/tasks`, `/users` e `/invitations` levam ao onboarding, nunca a "Sem permissão"). Unidade: `apps/admin/test/organization.test.ts:60`, `:73`, `:77`. A guarda quebrada à mão faz o unit e o e2e falharem (seção 2). |
| W6-AC2 | `creatorRole` do `createAuth` (`packages/auth/config/src/create-auth.ts:107`). | Integração: `packages/auth/config/test/access.test.ts:112`. Navegador: `apps/playwright/src/organization/onboarding.e2e.ts:35` lê `get-active-member` depois de criar pela tela e acha `owner`. |
| W6-AC3 | A troca: `setActiveOrganization` (`organization.server.ts:59`), `useSwitchOrganization` (invalida o cache e o router), ligada ao menu da barra lateral em `apps/admin/src/routes/_authed/route.tsx:31` e `apps/admin/src/layouts/admin-shell.tsx:104`. | Navegador: `apps/playwright/src/organization/switch-organization.e2e.ts:17` (duas organizações, uma task em cada, a troca no menu muda a lista e sobrevive ao reload). Unidade: `apps/admin/test/organization.test.ts:171` (uma organização de que a pessoa não é membro é recusada). A troca quebrada à mão faz o e2e falhar (seção 2). |
| W6-AC4 | `inviteMember` (`organization.server.ts:124`); o formulário só para quem tem `invitation:create` (`apps/admin/src/features/organization/pages/invitations-page.tsx:23`); a api decide pela matriz `ROLE_GRANTS`. | Integração: `packages/auth/config/test/access.test.ts:119` (`member` recebe 403, `admin` convida). Navegador: `apps/playwright/src/organization/invitation.e2e.ts:39` (o `owner` convida pela tela) e `:96` (o `member` vê os convites sem o formulário, e a api recusa o convite dele com 403). Integração da tela: `apps/admin/test/organization-pages.test.tsx:48` e `:58`. |
| W6-AC5 | `requireEmailVerificationOnInvitation: true` (`packages/auth/config/src/create-auth.ts:108`); a página de aceite mostra o motivo, sem botão de resposta. | Integração: `packages/auth/config/test/email.test.ts:270` (AUTH-INVITE-02 e 03, já existentes). Web: `apps/web/test/invitation-pages.test.tsx` "an email not verified, or another email, shows the reason and offers to sign out, with no answer button". |
| W6-AC6 | O link do e-mail: `acceptInvitationUrl` em `apps/api/src/utils/mail/log-mailer.ts:27`. A página: `apps/web/src/features/auth/pages/accept-invitation-page.tsx` (`/accept-invitation?id=`), que aceita e abre o admin (`:111`). O cadastro pelo convite volta à página: `apps/web/src/features/auth/pages/sign-up-page.tsx:22`. | Navegador: `apps/playwright/src/organization/invitation.e2e.ts:39`: o convidado, sem conta, abre o link do e-mail, cria a conta pela página, verifica, aceita, cai no admin com `role: admin` e `/organization/list` com uma organização só (decisão 2). |
| W6-AC7 | `listMembers` (`organization.server.ts:98`) lê `GET /organization/list-members` sem `organizationId`: o Better Auth usa a organização ativa da sessão. Tela `/members` ("Papéis"). | Integração com duas organizações: `packages/auth/config/test/members.test.ts:87` (cada papel de Acme vê só Acme; o dono da Globex vê só a Globex), `:97` (depois da troca, a lista segue a ativa), `:110` (pedir outra organização pelo id dá 403). Quebrar o filtro de organização da listagem do Better Auth faz `:87` e `:97` falharem (seção 2). |
| W6-AC8 | `updateMemberRole` e `removeMember` (`organization.server.ts:150` e `:158`), que mandam a organização ativa como texto (`:143`); os controles só para `member:update` e `member:delete` (`apps/admin/src/features/organization/pages/members-page.tsx:22`), nunca na própria linha (`apps/admin/src/features/organization/components/members-list.tsx:69`). | Integração contra o Better Auth real: `packages/auth/config/test/members.test.ts:126` e `:148` (para cada papel, o resultado e o efeito seguem `roleCan`), `:170` (nunca o membro de outra organização), `:194` (a armadilha do `===`, seção 4). Dar `member:update` e `member:delete` ao `member` no Better Auth, sem mudar `ROLE_GRANTS`, faz `:126` e `:148` falharem (seção 2). Tela: `apps/admin/test/organization-pages.test.tsx:84` e `:95`. |

Os cenários estão em `test-cases/organization/` (ORG-ONBOARD, ORG-SWITCH, ORG-MEMBERS) e em `test-cases/authentication/invitation.md` (AUTH-INVITE-08 a 24).

## 2. Comandos rodados

### Autoconferência (sobre `02eecf7`; a nota é o único commit depois)

```
$ bun install --frozen-lockfile
Checked 535 installs across 794 packages (no changes) [461.00ms]
```

```
$ bun run check
$ bun run format:check && bun run lint && bun run typecheck && bun run test && bun run test:tooling
$ bun fmt --check
$ oxlint && knip
$ bun run --parallel --filter '*' typecheck
$ bun run --filter '*' --filter '!./packages/tooling/*' test
$ bun run --filter './packages/tooling/*' test
[...]
EXIT 0 in 152s
```

152 s; 30 workspaces; 1527 testes, 1527 aprovados, 0 falhas, 0 pulados. Por workspace, os que a wave toca: `@tc96/admin` 153 testes em 21 arquivos, `@tc96/web` 125 em 13, `@tc96/api` 201 em 17, `@tc96/auth-config` 68 em 9, `@tc96/auth-actions` 123 em 18, `@tc96/auth-hooks` 57 em 10, `@tc96/auth-schemas` 74 em 7, `@tc96/playwright` 100 em 6. O `oxlint` deu só avisos em arquivos que a wave não toca.

A primeira rodada do `check` falhou num teste que já existia, e a correção está em `57a21cb`:

```
@tc96/auth-schemas test: +   "apps/admin/src/features/organization/pages/members-page.tsx:22: canRemove={Boolean(role && roleCan(role, 'member', 'delete'))}",
@tc96/auth-schemas test: +   "apps/admin/src/features/organization/pages/members-page.tsx:23: canUpdate={Boolean(role && roleCan(role, 'member', 'update'))}",
@tc96/auth-schemas test: (fail) the role vocabulary has one source > no source file outside src/access/ writes a role literal [264.36ms]
```

Ali, `'member'` é o recurso do Better Auth, não o papel; o arquivo entrou na lista de permitidos, com o motivo.

```
$ bun run agent-docs:check
@tc96/agent-docs check: ceiling	packages/auth/AGENTS.md	493	500
[...]
@tc96/agent-docs check: Exited with code 0
```

### Suíte de navegador

Postgres do compose num projeto próprio (`docker compose -p w6-e2e up -d --wait db`), portas 5432 e 3200 a 3202, derrubado com `down -v` no fim.

A primeira rodada parou no boot, pelo defeito conhecido da W5 (o banco `tc96_e2e` não existe num Postgres novo e a api sobe antes do global setup):

```
@tc96/playwright e2e: Error: Timed out waiting 120000ms from config.webServer.
EXIT 1 in 121s
```

O banco vazio foi criado uma vez à mão (`docker exec w6-e2e-db-1 createdb -U postgres tc96_e2e`). A rodada seguinte achou três specs antigos que esperavam `/tasks` para uma conta sem organização:

```
@tc96/playwright e2e:   ✘  13 [chromium] › src/auth/shared-session.e2e.ts:35:1 › signed in on the web, an admin page opens with no sign-in, for a user with no role or organization
@tc96/playwright e2e:   ✘  23 [chromium] › src/auth/signed-in-redirect.e2e.ts:28:3 › a signed-in visitor opening /sign-in goes to the admin, and the form never shows @auth (15.2s)
@tc96/playwright e2e:   ✘  24 [chromium] › src/auth/signed-in-redirect.e2e.ts:28:3 › a signed-in visitor opening /sign-up goes to the admin, and the form never shows @auth (15.0s)
    Expected pattern: /^http:\/\/localhost:3202\/tasks(\?.*)?$/
    Received string:  "http://localhost:3202/onboarding"
@tc96/playwright e2e:   33 passed (3.6m)
```

Correção em `02eecf7` (seção 4). Depois dela:

```
$ bun run test:e2e
@tc96/playwright e2e: Running 36 tests using 1 worker
@tc96/playwright e2e:   36 passed (2.6m)
EXIT 0 in 154s
```

154 s; 36 testes em 18 arquivos; 36 aprovados, 0 falhas, 0 pulados.

Os specs novos e os mudados, três vezes cada:

```
$ bun run test:e2e -- --repeat-each 3 --project=chromium src/organization/ src/auth/sign-up.e2e.ts src/auth/shared-session.e2e.ts src/auth/signed-in-redirect.e2e.ts
@tc96/playwright e2e: Running 41 tests using 1 worker
@tc96/playwright e2e:   41 passed (4.5m)
EXIT 0 in 269s
```

41 = 13 testes × 3, mais o setup e o teardown. Nenhum flaky.

### Cada regra quebrada à mão faz o teste dela falhar

Cada quebra foi feita num arquivo commitado, rodou e voltou com `git checkout`; a árvore ficou limpa depois de cada uma.

| Regra quebrada | Mudança | Resultado |
| --- | --- | --- |
| AC1, a guarda | `organization-state.ts:20`: a condição vira `false` | `organization.test.ts` 19 pass, 1 fail (`requireOrganization > sends a person with no organization…`); `onboarding.e2e.ts` 1 failed (`an account with no organization lands on the onboarding screen…`) |
| AC3, a troca | `setActiveOrganization` lê em vez de chamar `set-active` | `switch-organization.e2e.ts` 1 failed: `Error: expect(locator).toBeVisible() failed` |
| AC4, o formulário por papel | `invitations-page.tsx:23` mostra o formulário a todos | `organization-pages.test.tsx` 9 pass, 1 fail (`a member sees the pending invitations, with neither the form nor a cancel button`) |
| AC7, a lista por organização | o filtro `organizationId` sai de `listMembers` no `adapter.mjs` do Better Auth (numa cópia privada do arquivo, que tem hardlink com outros worktrees; o conteúdo voltou, conferido com `cmp`) | `members.test.ts` 6 pass, 2 fail (`shows only the members of the active organization…`, `follows the switch…`) |
| AC8, a matriz | `access-control.ts`: o `member` do Better Auth ganha `member: ['update', 'delete']`, `ROLE_GRANTS` igual | `members.test.ts` 6 pass, 2 fail (`only a role with member:update…`, `only a role with member:delete…`) |
| AC8, a tela | `members-page.tsx`: `roleCan(role, 'member', 'update')` vira `true` | `organization-pages.test.tsx` 9 pass, 1 fail (`a member sees every member and their role, with no control`) |
| AC8, o `organizationId` | o admin deixa de mandar `organizationId` | `organization.test.ts` 19 pass, 1 fail (`updateMemberRole and removeMember: send the membership id and the active organization as a string`) |
| Convites pendentes | o filtro `status === 'pending'` sai | `organization.test.ts` 18 pass, 2 fail |
| AC6, o link do e-mail | `/accept-invitation` vira `/sign-in` | `mail.test.ts` 4 pass, 1 fail |
| Id do convite na web | qualquer id é aceito | `invitation-pages.test.tsx` 9 pass, 2 fail |
| Convite que não vale mais | o 400 sem código volta à mensagem em inglês | `invitation.test.ts` 5 pass, 1 fail |

### Testes do escopo, enquanto trabalhava

| Comando | Tempo | Arquivos | Testes | Aprovados | Falhas | Pulados |
| --- | --- | --- | --- | --- | --- | --- |
| `bun test` em `apps/admin` | 5.54s | 21 | 152 | 152 | 0 | 0 |
| `bun test test/members.test.ts` em `packages/auth/config` | 5.40s | 1 | 8 | 8 | 0 | 0 |
| `bun test` em `apps/web` | 1.90s | 13 | 125 | 125 | 0 | 0 |
| `bun test` em `packages/auth/actions` | 0.21s | 18 | 123 | 123 | 0 | 0 |
| `bun test` em `apps/playwright` | 0.13s | 6 | 100 | 100 | 0 | 0 |

## 3. Dependências adicionadas

- `@tc96/auth-schemas` (`workspace:*`) em `apps/admin`: os papéis e `roleCan` que as telas de convite e de membros leem. O admin já lia a matriz só pelo api; agora decide o que mostrar.
- Nenhum pacote externo. O cliente da web ganhou o `organizationClient()` de `better-auth/client/plugins`, que já vinha com o `better-auth`.

## 4. Desvios

- **A lista de membros com papel é uma tela nova, `/members` ("Papéis").** A tela `/users` ("Membros") vem do api de users e segue editando o nome. Juntar as duas misturaria o api de users com o do Better Auth na mesma tela.
- **A troca de papel e a remoção não têm spec de navegador.** A spec pede integração para AC7 e AC8; elas rodam contra o Better Auth real (`members.test.ts`).
- **O admin manda `organizationId` ao trocar o papel e ao remover.** O `update-member-role` e o `remove-member` do Better Auth comparam a organização do membro (texto) com a ativa da sessão (número) por `===`, e recusam até o `owner` quando a chamada não traz `organizationId`. `members.test.ts:194` fixa a armadilha: ele falha quando o Better Auth corrigir.
- **Quatro cenários aposentados.** TASKS-ADMIN-11 e 12 e USERS-ADMIN-09 e 10 provavam "Sem permissão" e "Verificar de novo" para uma conta sem organização, que agora vai ao onboarding. Os specs `src/tasks/no-organization.e2e.ts` e `src/users/no-organization.e2e.ts` saíram; ORG-ONBOARD-02 toma o lugar. O "Sem permissão" segue provado em integração (TASKS-ADMIN-03).
- **Três specs antigos mudaram.** `sign-up.e2e.ts` agora passa pelo onboarding em vez do "Sem permissão". `shared-session.e2e.ts:35` cai no onboarding, com o título (prova de AUTH-SESSION-13) mantido. `signed-in-redirect.e2e.ts` dá uma organização à conta, porque prova o redirect, não a falta de organização.
- **Nova tag `@organization`** na suíte de navegador, registrada em `docs/guidelines/testing.md` e no `AGENTS.md` dela.

## 5. Itens abertos

- O defeito da W5 segue: num Postgres novo, `bun run test:e2e` para no boot até alguém criar `tc96_e2e` à mão.
- A W7 (times) vai bater na mesma comparação por `===`: as rotas de time do Better Auth comparam `team.organizationId` com a organização ativa.
- `apps/admin/test/sign-out.test.ts:41` tem um aviso `no-unsafe-optional-chaining` do `oxlint`, anterior à wave.

## 6. O que um projeto perde

Um projeto nascido antes desta wave:

- deixa quem acaba de se cadastrar no "Sem permissão" do admin, sem jeito de criar a primeira organização. Para portar: `apps/admin/src/features/organization/` (guarda, onboarding), `ONBOARDING_PATH` em `config/constants.ts`, a rota `routes/_authed/onboarding/` e o `organizationGuard` no `beforeLoad` de `routes/_authed/route.tsx`;
- não mostra a organização ativa nem troca de organização: a prop `organizations` do `AdminShell` e o `useSwitchOrganization`;
- não convida pela tela nem cancela convite: `routes/_authed/invitations/`, `invite-member-form`, `invitations-list` e a seção "Convites" em `SETTINGS_NAVIGATION`;
- não lista os membros com papel, nem troca papel ou remove: `routes/_authed/members/`, `members-list` e a seção "Papéis";
- manda o convite por e-mail para lugar nenhum: o log mailer da api ganha `acceptInvitationUrl` e passa a ler `WEB_URL` (`DevMailerEnv`), e o `OutboxMessage` do convite ganha `url`;
- não tem a página de aceite na web nem o cadastro pelo convite: `apps/web/src/pages/accept-invitation.astro`, `features/auth/pages/accept-invitation-page.tsx`, `lib/invitation-links.ts`, e as mudanças de `sign-in-page.tsx` e `sign-up-page.tsx` (`?invitation=`);
- não lê, aceita nem recusa convite pelo cliente: `getInvitation`, `acceptInvitation` e `rejectInvitation` em `@tc96/auth-actions`; `useInvitation` e o `organizationClient()` no `createAuthClient` de `@tc96/auth-hooks`;
- precisa de `@tc96/auth-schemas` nas dependências do admin;
- tem os specs `no-organization` de tasks e users, que passam a falhar com a guarda; eles saem, e `sign-up`, `shared-session` e `signed-in-redirect` mudam como na seção 4.
