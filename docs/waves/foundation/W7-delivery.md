# W7: nota de entrega

Branch `claude/wave-w7-workspaces-admin-f4ee9e`. Ela foi cortada da branch da W6 (`claude/wave-w6-organization-onboarding-9e1b81` @ `5b67b22`). Os dois commits seguintes da W6, até `6511569`, entraram por merge commit. Depois, `origin/main` @ `9f8b70f` entrou também por merge commit: é a W6 em squash (#181), com a mesma árvore de `6511569`. Os conflitos desse merge vieram só do squash repetir a W6, e foram resolvidos com o lado desta branch, que já continha `6511569`. A árvore depois do merge é igual à de antes.

## 1. Critérios

| ID | Onde está | Como foi conferido |
| --- | --- | --- |
| W7-AC1 | Os times ligados em `packages/auth/config/src/create-auth.ts:184` (`teams.enabled`), com `dynamicAccessControl` desligado em `:185`. Quem cria entra no workspace pelo hook depois de `/organization/create-team` em `:233`, com `findOrCreateTeamMember` em `:238`. As permissões `team` de cada papel em `packages/auth/schemas/src/access/grants.ts:22` (owner), `:31` (admin) e `:40` (member, vazio). As tabelas em `packages/infra/database/src/schemas/auth.ts:123` (`teams`) e `:136` (`team_members`), migração `packages/infra/database/drizzle/0009_teams_and_platform_admin.sql`. | `packages/auth/config/test/workspaces.test.ts:144` (o workspace padrão), `:157` (owner e admin criam e entram), `:173` (member recusado, nada gravado), `:185` (renomear) e `:198` (apagar). Quebras B1, B2 e B4 da seção 2. |
| W7-AC2 | O Better Auth pede `member:update` para pôr e `member:delete` para tirar alguém de um time. Essas permissões estão em `packages/auth/schemas/src/access/grants.ts:20`, `:29` e `:38`. | `packages/auth/config/test/workspaces.test.ts:216` (pôr e tirar), `:230` (member recusado, ele mesmo incluído) e `:248` (quem é de fora, nem por um owner). Quebra B3. |
| W7-AC3 | O filtro por organização é o do adapter do Better Auth (`findTeamById` e `listTeams` com `organizationId`). Cada escrita do admin manda a organização ativa como texto, em `apps/admin/src/features/workspaces/functions/workspaces.server.ts:69` (`inActiveOrganization`). `teams` e `team_members` ficam fora da RLS, com o motivo em `packages/infra/database/test/tenancy.test.ts:26` e `:28` e em ADR 0015. | `packages/auth/config/test/workspaces.test.ts:264` (a lista segue a troca), `:282` (outra organização pelo id), `:291` (renomear, apagar e preencher o de outra organização pelo id) e `:308` (membros listados só a quem está no workspace), todos com duas organizações. Quebras B10 e B11. |
| W7-AC4 | A tela `/workspaces`: `apps/admin/src/routes/_authed/workspaces/index.tsx`, o servidor em `apps/admin/src/features/workspaces/functions/workspaces.server.ts:30`, e os controles por papel em `apps/admin/src/features/workspaces/pages/workspaces-page.tsx:19` a `:26` (`roleCan`). | Integração: `apps/admin/test/workspaces.test.ts` (4 testes) e `apps/admin/test/workspaces-pages.test.tsx:36` (owner e admin com os controles) e `:48` (member sem controle). Quebra B12. Navegador: `apps/playwright/src/organization/workspaces.e2e.ts:24`. |
| W7-AC5 | O plugin `admin` em `packages/auth/config/src/create-auth.ts:254`, com os papéis de `packages/auth/schemas/src/access/platform.ts:59` (`PLATFORM_ROLE_GRANTS`). As colunas em `packages/infra/database/src/schemas/users.ts:14` a `:17` e `sessions.impersonatedBy` em `packages/infra/database/src/schemas/auth.ts:50`. A tela `/platform`: `apps/admin/src/features/platform/functions/platform.server.ts:18`, `:51` e `:56`. | `packages/auth/config/test/platform-admin.test.ts:107` (lista as pessoas de toda organização e de nenhuma), `:121` (banir encerra as sessões e recusa o login com `BANNED_USER`; desbanir deixa entrar) e `:143` (sessões). Quebra B9. Navegador: `apps/playwright/src/platform/ban-user.e2e.ts:21`. |
| W7-AC6 | `adminRoles` é só o `admin` da plataforma (`packages/auth/config/src/create-auth.ts:254`), `adminUserIds` não é usado, e nenhum papel tem `impersonate`, `impersonate-admins` ou `set-role` (`packages/auth/schemas/src/access/platform.ts:59`). O papel tem `input: false` no plugin. A tela recusa em `apps/admin/src/features/platform/functions/platform.server.ts:28`. | `packages/auth/config/test/platform-admin.test.ts:158` (403 em toda rota `/admin/*` para owner, admin e member de organização, e nada muda), `:176` (401 sem sessão), `:187` (personificação recusada, nenhuma sessão gravada), `:203` (`set-role` e `admin-update-user` com papel recusados), `:225` (cadastro com papel: 400 `FIELD_NOT_ALLOWED`; o próprio `update-user` com papel: 400) e `:255` (o admin da plataforma não ganha nada numa organização). Quebras B6, B7, B8 e B13. Navegador: `apps/playwright/src/platform/ban-user.e2e.ts:64`. |
| W7-AC7 | `packages/auth/schemas/src/access/platform.ts:13` (`PLATFORM_STATEMENTS`), `:39` (`PLATFORM_ROLES`), `:59` (`PLATFORM_ROLE_GRANTS`) e `:71` (`platformRoleCan`). O Better Auth os recebe por `packages/auth/config/src/platform-access-control.ts:9` e `:18`. A matriz da organização segue em `grants.ts`. | `packages/auth/config/test/access.test.ts:118` (cada papel da organização autorizado exatamente o que `roleCan` responde, em todo recurso), `:134` (os statements da plataforma são os do plugin), `:139` (cada papel da plataforma tem exatamente o que os grants dão) e `:145` (`userHasPermission` responde o mesmo que `platformRoleCan`, em toda ação). Do lado do contrato: `packages/auth/schemas/test/access.test.ts:87` a `:136`. Quebras B5, B6 e B7. |
| W7-AC8 | `packages/ui/src/layouts/page-layout.tsx:27` (`PageProvider`), `:39` (`PageLayout`), `:60` (`PageNotice`) e `:80` (`usePage`); `apps/admin/src/layouts/page-layout.tsx` e `apps/web/src/layouts/page-layout.tsx`. | `packages/ui/test/page-layout-name.test.ts:27` varre os fontes das apps e dos pacotes procurando os nomes antigos, e `:31` confere o que `@tc96/ui/layouts/page-layout` exporta. Quebra AC8. |

Os cenários estão em `test-cases/organization/workspaces.md` (ORG-TEAMS-01 a 17), `test-cases/authorization/platform-admin.md` (AUTHZ-PLATFORM-01 a 16) e `test-cases/navigation/page-layout.md` (NAV-LAYOUT-01 e 02). Um script conferiu que cada prova citada existe no arquivo com o mesmo `describe` e o mesmo nome de teste.

## 2. Comandos rodados

A primeira rodada final do `check` foi sobre `a5a5b27`. Depois do merge de `origin/main` @ `9f8b70f`, ele rodou de novo sobre `95c26b6`: `exit=0 seconds=162`, 1046 arquivos formatados, 1574 testes (1449 de `test`, 125 de `test:tooling`), 0 falhas, 0 pulados. Nada rodou em paralelo: cada comando rodou sozinho na máquina. A saída abaixo é a da rodada sobre `a5a5b27`.

```
$ bun install --frozen-lockfile
Checked 535 installs across 794 packages (no changes) [70.00ms]
```

```
$ bun run check
$ bun run format:check && bun run lint && bun run typecheck && bun run test && bun run test:tooling
$ bun fmt --check
All 1046 files are formatted.
$ oxlint && knip
[...]
exit=0 seconds=163
```

O `oxlint` deu 9 avisos, todos anteriores a esta wave e nenhum num arquivo novo dela, e nenhum erro. O `knip` não apontou nada. Os testes do `check`, por workspace, sem nenhum `skip` em nenhum deles:

| Workspace | Arquivos | Testes | Passaram | Falharam | Tempo |
| --- | --- | --- | --- | --- | --- |
| `@tc96/api` | 17 | 201 | 201 | 0 | 49.41s |
| `@tc96/admin` | 24 | 166 | 166 | 0 | 5.42s |
| `@tc96/web` | 13 | 125 | 125 | 0 | 2.10s |
| `@tc96/database` | 13 | 123 | 123 | 0 | 41.02s |
| `@tc96/auth-config` | 11 | 93 | 93 | 0 | 38.43s |
| `@tc96/auth-schemas` | 7 | 81 | 81 | 0 | 0.30s |
| `@tc96/auth-api` | 5 | 66 | 66 | 0 | 7.14s |
| `@tc96/ui` | 3 | 11 | 11 | 0 | 0.17s |
| `@tc96/playwright` (unidade) | 6 | 100 | 100 | 0 | 0.11s |
| os outros 13 de `test` | | 484 | 484 | 0 | |
| os 8 de `test:tooling` | 15 | 125 | 125 | 0 | |

```
$ bun run agent-docs:check
[...]
@tc96/agent-docs check: overlap12_total	0
@tc96/agent-docs check: Exited with code 0
```

As duas primeiras rodadas do `check` falharam, e cada falha virou um commit. As saídas literais:

```
@tc96/api test: (fail) POST /api/auth/sign-up/email: the account > an email in capitals is the taken lower-case account: the same answer as a new email, and no second row [294.99ms]
@tc96/api test: -     "role": "user",
@tc96/api test: +     "role": null,
@tc96/api test: (fail) POST /api/auth/sign-up/email: the refusals > a taken email gets the same status and body as a new one, and sends no link [264.39ms]
@tc96/api test:  199 pass
@tc96/api test:  2 fail
```

Corrigida em `8d78fa4` (seção 4).

```
@tc96/affected-tests test: (fail) the reader lists hold for this repository > every workspace whose tests read the root is repository-wide or a reader [33.45ms]
@tc96/affected-tests test: + [
@tc96/affected-tests test: +   "@tc96/ui",
@tc96/affected-tests test: + ]
```

Corrigida em `a5a5b27`. `page-layout-name.test.ts` lê os fontes de toda app e todo pacote, então `@tc96/ui` entrou em `repositoryWide` de `.github/ci/plan.json`.

### O navegador

O dono criou `apps/playwright/.env` nesta worktree, uma cópia de `.env.example`. O banco veio de um Postgres novo, o projeto compose `w7-e2e`, na porta 5432, com os apps em 3200 a 3202. A suíte rodou sobre `a6db39d`, sozinha na máquina.

A primeira rodada não subiu os apps: o banco `tc96_e2e` não existia, que é o defeito conhecido. O Playwright não mostrou o erro da api, só o tempo esgotado:

```
$ bun run test:e2e
@tc96/playwright e2e: Error: Timed out waiting 120000ms from config.webServer.
@tc96/playwright e2e: error: "playwright" exited with code 1
exit=1 seconds=121
```

Rodei uma vez `docker compose -p w7-e2e exec -T db createdb -U postgres tc96_e2e`, que criou o banco vazio, e rodei a suíte de novo:

```
$ bun run test:e2e
[...]
@tc96/playwright e2e:   ✓  30 [chromium] › src/organization/workspaces.e2e.ts:24:1 › an owner creates a workspace, puts a member in it and sees it listed; the member sees it with no control @organization (7.2s)
@tc96/playwright e2e:   ✓  31 [chromium] › src/platform/ban-user.e2e.ts:21:1 › the platform admin bans a user of another organization: the user's session ends and sign-in is refused until the unban @platform (4.3s)
@tc96/playwright e2e:   ✓  32 [chromium] › src/platform/ban-user.e2e.ts:64:1 › an organization owner who is not a platform admin gets "Sem permissão" on the platform screen @platform (602ms)
[...]
@tc96/playwright e2e:   39 passed (2.7m)
exit=0 seconds=162
```

Foram 39 testes em 23 arquivos, o setup e o teardown incluídos: 39 passaram, 0 falharam, 0 foram pulados.

```
$ bun --bun --env-file=.env playwright test --repeat-each 3 src/organization/workspaces.e2e.ts src/platform/
[...]
  11 passed (53.9s)
exit=0 seconds=54
```

São os três specs novos, 3 vezes cada (9 passaram, 0 falharam), mais o setup e o teardown.

Cada spec novo também falha quando a sua regra é falsa. Fiz uma rodada com três quebras independentes, uma para cada spec, e desfiz as três depois (`git checkout`):

- **E1:** a tela de workspaces oferece renomear a qualquer papel.
- **E2:** o 403 da plataforma deixa de ser o estado recusado.
- **E3:** o admin da plataforma perde o `ban` em `PLATFORM_ROLE_GRANTS`.

```
  ✘  2 [chromium] › src/organization/workspaces.e2e.ts:24:1 › an owner creates a workspace, puts a member in it and sees it listed; the member sees it with no control @organization (10.9s)
  ✘  3 [chromium] › src/platform/ban-user.e2e.ts:21:1 › the platform admin bans a user of another organization: the user's session ends and sign-in is refused until the unban @platform (9.1s)
  ✘  4 [chromium] › src/platform/ban-user.e2e.ts:64:1 › an organization owner who is not a platform admin gets "Sem permissão" on the platform screen @platform (5.6s)
    > 63 |       await expect(seen.getByRole('button')).toHaveCount(0)
    > 47 |       await expect(page.getByRole('status').filter({ hasText: `${target.name} foi banida` })).toBeVisible()
    > 72 |     await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
  3 failed
  2 passed (40.5s)
```

No fim, `docker compose -p w7-e2e down -v` parou o banco e apagou o volume. As portas 5432 e 3200 a 3202 ficaram livres.

### Cada teste novo falha quando a regra dele é falsa

Cada regra foi quebrada uma vez, o teste dela rodou e falhou, e a mudança foi desfeita. As saídas literais, cortadas no que importa:

```
## AC8: re-export useWorkspace from apps/web/src/layouts/page-layout.tsx
+   "apps/web/src/layouts/page-layout.tsx:38",
(fail) the page layout keeps its name > no source of the apps or packages uses the old workspace names of the page layout [46.19ms]
 1 pass
 1 fail

## B1: the creator no longer joins the workspace (early return in the after hook)
(fail) creating, renaming and deleting a workspace follow ROLE_GRANTS > an owner and an admin create a workspace in the active organization and join it [112.33ms]
 0 pass
 1 fail

## B2: member granted team create, update and delete
(fail) creating, renaming and deleting a workspace follow ROLE_GRANTS > a member cannot create a workspace, and nothing is written [104.82ms]
(fail) creating, renaming and deleting a workspace follow ROLE_GRANTS > an owner and an admin rename a workspace; a member cannot [362.33ms]
(fail) creating, renaming and deleting a workspace follow ROLE_GRANTS > an owner and an admin delete a workspace; a member cannot [277.21ms]
 5 pass
 3 fail

## B3: member granted member update and delete
(fail) putting a member in a workspace and taking one out follow ROLE_GRANTS > a member puts nobody in a workspace and takes nobody out, themself included [337.22ms]
 0 pass
 1 fail

## B4: member granted team actions, the contract's matrix test
(fail) workspaces in ROLE_GRANTS > owner and admin create, rename and delete a workspace; member does none of the three [0.20ms]
 1 pass
 1 fail

## B5: the organization roles Better Auth runs grant team actions to every role
(fail) the organization matrix, as Better Auth authorizes it > every role is authorized exactly the actions roleCan answers, on every resource [0.84ms]
 0 pass
 1 fail

## B6: the platform roles Better Auth runs grant impersonate
(fail) platformAccessControl and platformAccessRoles > grant each platform role exactly PLATFORM_ROLE_GRANTS [0.26ms]
(fail) platformAccessControl and platformAccessRoles > the admin plugin answers each platform role exactly what platformRoleCan answers, on every action [3.58ms]
 1 pass
 2 fail
(fail) nobody impersonates or changes a platform role through the api, the platform admin included > the platform admin is refused impersonation, and no impersonating session is written [77.40ms]
 0 pass
 1 fail

## B7: the platform admin granted set-role
(fail) PLATFORM_STATEMENTS and PLATFORM_ROLE_GRANTS > the platform admin lists, reads and bans users, and lists and revokes sessions: nothing else [0.20ms]
(fail) PLATFORM_STATEMENTS and PLATFORM_ROLE_GRANTS > no platform role impersonates or changes a platform role [0.16ms]
 1 pass
 2 fail
(fail) nobody impersonates or changes a platform role through the api, the platform admin included > the platform admin is refused setting a platform role, by set-role and by update-user, and Olivia's stays user [89.43ms]
 0 pass
 1 fail

## B8: the plain platform user granted user:list
(fail) only the platform admin reaches /admin/* > whoever is not a platform admin, the owner and the admin of an organization included, gets 403 on every route, and nothing changes [147.54ms]
 1 pass
 1 fail

## B9: the platform admin without ban
(fail) the platform admin > a ban ends the user's sessions and refuses every new one; an unban lets the user in again [143.04ms]
 0 pass
 1 fail

## B10: Better Auth's findTeamById ignores the organization
(fail) workspaces stay inside the active organization > an owner does not rename, delete or fill another organization's workspace, named by id [366.56ms]
 0 pass
 1 fail

## B11: Better Auth's listTeams ignores the organization
(fail) workspaces stay inside the active organization > the list shows only the workspaces of the active organization, and follows the switch [93.02ms]
 0 pass
 1 fail

## B12: the workspaces page offers renaming to any role
(fail) WorkspacesPage > a member sees the workspaces and their members, with no control [2.79ms]
 5 pass
 1 fail

## B13: a 403 of list-users is no longer the refused state
(fail) listPlatformUsers > a 403 or a 401 is the refused state, never an error; any other failure throws [1.54ms]
 2 pass
 1 fail
```

B10 e B11 mudam o Better Auth, não o código desta wave. B10 foi feita direto em `node_modules/better-auth/dist/plugins/organization/adapter.mjs`, que é um hardlink para o cache do Bun (69 links), por alguns segundos, e foi desfeita na hora. O sha256 do arquivo depois dela é o mesmo de antes (`f7e0f305…`). A cópia da W6 é outro inode, então a W6 não viu a mudança. B11 foi feita numa cópia privada do arquivo nesta worktree. Essa cópia ficou com o conteúdo original e um link só.

## 3. Dependências adicionadas

Nenhuma. O plugin `admin` e os times vêm do `better-auth` que já está no catálogo. `@tc96/playwright` já dependia de `@tc96/auth-schemas`.

## 4. Desvios

- **O menu mostra "Plataforma" a todo mundo.** Quem não é admin da plataforma vê "Sem permissão" na tela, que é um estado da página, nunca um redirect. Esconder a entrada e barrar a rota antes de carregar é da W8.
- **O admin da plataforma precisa de uma organização para passar pela guarda do admin.** A guarda das rotas privadas manda para o onboarding quem não tem organização. O e2e dá ao admin da plataforma uma organização própria.
- **`teams.enabled` e `dynamicAccessControl.enabled` são fixos**, seja o que for que `options.organization` diga. As tabelas têm times e não têm papéis dinâmicos. O tipo dos endpoints de time no Better Auth só existe com os dois literais.
- **Quem cria um workspace entra nele por um hook.** O Better Auth só põe o criador no time padrão. Sem o hook, o criador não poderia ver a lista de membros do workspace que criou, porque `list-team-members` responde só a quem está no time.
- **O cadastro com e-mail já usado devolve o papel `user`.** O plugin `admin` dá o papel num hook de criação, e a resposta inventada para um e-mail já usado não passa por esse hook. Sem a correção, essa resposta trazia `role: null`, e a de um e-mail novo trazia `role: "user"`: só o papel já dizia que a conta existia. O `customSyntheticUser` em `packages/auth/config/src/create-auth.ts:204` põe `DEFAULT_PLATFORM_ROLE` na resposta inventada. A prova são os dois testes de `apps/api/test/sign-up.test.ts` que já existiam, em `:67` e `:117`, e que falharam sem a correção (seção 2). A spec não previa essa mudança.
- **O primeiro admin da plataforma é gravado por SQL por quem opera o banco.** Nenhuma rota dá o papel (ADR 0015). O roteiro de demo mostra o comando.

## 5. Itens abertos

- A tabela de ADRs de `docs/README.md` não tem a linha da 0014. A falta é anterior a esta wave.
- O `WorkspaceSwitcher` e o `ShellWorkspace` do shell de `@tc96/ui` ainda usam a palavra "workspace" para a organização.
- Num Postgres novo, `bun run test:e2e` falha com `database 'tc96_e2e' does not exist`, até alguém rodar `createdb tc96_e2e` à mão. É o defeito conhecido das waves anteriores, e esta wave também precisou da criação à mão. Quando ele acontece, o Playwright mostra só `Timed out waiting 120000ms from config.webServer`, sem o erro da api.
- Um `member` não vê os membros de um workspace em que não está, porque o Better Auth responde 403. A tela diz isso, e a regra não foi decidida.
- O aviso `no-empty-pattern` do oxlint em `apps/playwright/src/fixtures.ts:163` é anterior a esta wave.

## 6. O que um projeto perde

Um projeto nascido antes desta wave não tem:

- **A migração `0009_teams_and_platform_admin`**:
  - as tabelas `teams` e `team_members`
  - `sessions.active_team_id` e `sessions.impersonated_by`
  - `invitations.team_id`
  - `users.role`, `users.banned`, `users.ban_reason` e `users.ban_expires`

  As tabelas novas ficam fora da RLS, com o motivo em `tenancy.test.ts`.
- **A resposta do cadastro para um e-mail já usado com o papel `user`** (`customSyntheticUser`). Um projeto que ligar o plugin `admin` sem isso volta a revelar quais contas existem.
- **`@tc96/ui` em `repositoryWide`** de `.github/ci/plan.json`.
- **Os times no `createAuth`**: `teams.enabled` e `dynamicAccessControl` fixos, e o hook que põe o criador no workspace. `AuthTables` passa a pedir `teams` e `teamMembers`.
- **O plugin `admin`**, com `platformAccessControl` e `platformAccessRoles`, e o contrato da plataforma em `@tc96/auth-schemas/access`: `PLATFORM_STATEMENTS`, `PLATFORM_ROLES`, `platformRoleSchema`, `DEFAULT_PLATFORM_ROLE`, `PLATFORM_ROLE_GRANTS` e `platformRoleCan`.
- **A troca de nome do layout**:

  | Antes | Depois |
  | --- | --- |
  | `WorkspaceLayout` | `PageLayout` |
  | `WorkspaceProvider` | `PageProvider` |
  | `useWorkspace` | `usePage` |
  | `WorkspaceNotice` | `PageNotice` |
  | `createWorkspaceStore` | `createPageStore` |
  | `@tc96/ui/layouts/workspace-layout` | `@tc96/ui/layouts/page-layout` |
  | a chave de vocabulário `workspace` da web | `page` |

  Um projeto que importa os nomes antigos não compila.
- **As telas `/workspaces` e `/platform` do admin**, com as entradas do menu.
- **Os testes**:
  - `workspaces.test.ts` e `platform-admin.test.ts` de `@tc96/auth-config`
  - a matriz contra o Better Auth em `access.test.ts`
  - os testes do admin
  - `page-layout-name.test.ts`
  - os dois specs de navegador, com a tag `@platform` e a fixture `grantPlatformAdmin`
