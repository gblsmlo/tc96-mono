# tc96-mono

Template de partida para validar SaaS. Um produto novo nasce de uma cópia deste repositório e passa a ser dono dela: api, admin e site prontos, autenticação por e-mail com organizações, banco com isolamento por tenant, testes e regras de dependência que o próprio repositório prova. Monorepo Bun, com o Bun como runtime e toolkit.

```
apps/web ─┐                                              ┌─► packages/auth/schemas (contract)
          ├─► packages/auth/{actions,hooks,forms} (client)┘
apps/api ─┼─► packages/auth/{config,api} (sdk) ──────────► packages/infra/database (só tipos)
          ├─► packages/core/users (domain) ──────────────► packages/infra/* (infra)
apps/admin ┈┈ type App ┈┈► apps/api                       packages/ui (ui): só os apps
```

`──►` é import de código. `┈┈►` é import só de tipo: em runtime, o admin conversa com o api por HTTP.

## Instalação

Para rodar este repositório na sua máquina. Para criar um produto a partir dele, veja [Novo projeto a partir do template](#novo-projeto-a-partir-do-template).

Precisa de [Bun](https://bun.sh) 1.5.0 e Docker, com as portas 3000, 3001, 4000 e 5432 livres.

```bash
git clone https://github.com/gblsmlo/tc96-mono.git && cd tc96-mono
bun install
bun run env:copy                    # cria os .env a partir dos exemplos, sem mexer nos que já existem
docker compose up -d --wait db      # só o Postgres; sem o "db", sobem também a api e o admin em container
bun run db:migrate                  # cria as tabelas
bun run dev                         # site :3000, api :3001, admin :4000
```

### A primeira conta

Não há usuário padrão, e os do `bun run db:seed` não têm senha. O `db:seed` também esvazia todas as tabelas: rode antes de criar a conta, ou não rode.

1. Cadastre um e-mail qualquer em http://localhost:3000/sign-up.
2. Copie o link de confirmação do terminal do `bun run dev`. Em desenvolvimento nenhum e-mail é enviado: o link sai no log da api.
3. Abra o link: ele confirma o e-mail e entra na conta.
4. Em http://localhost:4000, crie a organização. As tasks pertencem a ela.

A mesma conta vale para o site, o admin, o desktop e o celular.

### Desktop e celular (opcionais)

Os dois usam o `bun run dev`, que fica rodando em outro terminal.

- **Desktop:** `bun run dev:desktop`. Precisa do Rust e de pacotes do sistema, listados em [`apps/desktop/README.md`](apps/desktop/README.md).
- **Celular:** `bun run dev:mobile` mostra o QR code e os atalhos. Num aparelho, troque `localhost` pelo IP da máquina em `apps/mobile/.env`. O Expo Go não serve para testar a sessão: dentro dele o app se identifica como `exp://`, e a api só confia em `tc96://`. É preciso instalar o app no aparelho ou num emulador, e ainda não há comando para isso. Veja [`apps/mobile/README.md`](apps/mobile/README.md).

### Se algo não sobe

- **O admin abre em outra porta, ou mostra uma versão antiga:** um container do admin está na 4000. Rode `docker compose stop admin api` e reinicie o `bun run dev`.
- **O banco recusa o usuário `tc96_api`:** o volume do Postgres é antigo. `docker compose down -v` recria o banco e apaga os dados dele.
- **A porta 3000 continua ocupada depois de parar o `dev`:** rode `bunx astro dev stop` em `apps/web`.

## Novo projeto a partir do template

Com Bun e Docker instalados:

```bash
git clone https://github.com/gblsmlo/tc96-mono.git meu-saas && cd meu-saas
bun install                     # instala o próprio template:init (ele roda o bun install de novo depois do rename)
bun run template:init acme      # @tc96/ vira @acme/, bun install, os .env, o banco e as migrations
# em apps/admin/.env, troque RETURN_TO_COOKIE_NAME=tc96_return_to por um nome do projeto (acme_return_to)
bun run check                   # o projeto novo nasce verde (cerca de 50 s)
git add -A && git commit -m "chore: Start acme from the tc96-mono template"
bun run dev                     # api :3001, admin :4000, web :3000
```

Com tudo de pé, o cadastro e o login por e-mail estão em http://localhost:3000/sign-up e http://localhost:3000/sign-in, e a api do Better Auth responde em http://localhost:3001/api/auth/* (`GET /api/auth/ok` confirma que ela subiu). Para parar, interrompa o `bun run dev` e rode `bunx astro dev stop` em `apps/web`: o servidor de dev do Astro continua de pé sozinho e segura a porta 3000. Na primeira vez, um clone fresco chegou ao primeiro login em cerca de 90 segundos (TPL-01, 2026-11-14), quase tudo no `bun run check`.

O `template:init` imprime cada passo e pode rodar de novo com o mesmo escopo: não sobrescreve um `.env` existente, troca o segredo de exemplo do Better Auth por um aleatório e só renomeia uma vez. Um passo que falha diz qual foi e lista o que falta rodar. Sem Docker, use `bun run template:init acme --skip-db` e rode depois `docker compose up -d --wait db` e `bun run db:migrate`. O nome do banco, o usuário e os serviços do compose continuam `tc96`, e o `RETURN_TO_COOKIE_NAME` do admin também: o `template:init` só renomeia o escopo `@tc96/`, então troque o nome do cookie à mão, no `.env` e em cada ambiente de deploy, para dois apps nascidos do template no mesmo host não lerem o cookie um do outro; `CHANGELOG.md` e `.tc96-template.json` guardam a história do template e não são renomeados; `.specs/`, o planejamento local fora do git, também não.

O projeto guarda em `.tc96-template.json` a versão do template de que nasceu. `bun run template:check` compara essa versão com o `CHANGELOG.md` do template (o do GitHub por padrão, pela API de conteúdo, com `GITHUB_TOKEN`, `GH_TOKEN` ou o token do `gh` quando o template é privado; `--changelog <caminho ou URL>` ou `TC96_TEMPLATE_CHANGELOG` para outro) e lista as entradas que o projeto ainda não portou: sai com 0 quando está em dia, 1 quando está atrás e 2 quando não consegue ler o arquivo ou o CHANGELOG. Ele fica fora do `check`. Depois de portar as entradas, atualize a `version` do arquivo à mão. Uma melhoria genérica nasce no template, entra no CHANGELOG dele e é portada para os projetos vivos.

## Estrutura

Cada workspace declara no `package.json` um manifesto `tc96` com o seu kind; o `.oxlintrc.json` guarda, por pasta de kind, quem pode importar quem, e o `bun run lint` confere.

```
apps/                         app: o que sobe (entre apps, só import type)
  api/                        @tc96/api      Elysia, :3001; a raiz de composição (env, banco, auth)
  admin/                      @tc96/admin    TanStack Start, :4000; fala com o api pelo Eden (type App)
  web/                        @tc96/web      Astro, :3000; o site público e as páginas de auth
packages/
  core/users/                 @tc96/users    domain: contrato, porta, regras e use-cases de uma entidade
  core/tasks/                 @tc96/tasks    domain: as tasks da organização, numa tabela de tenant (TASKS-01)
  infra/                      infra: o técnico, sem regra de negócio
    database/                 @tc96/database        as tabelas (users, tasks e as seis do Better Auth), os stores, migrations, seeds, createDb
    env/                      @tc96/env             createEnv e os formatos de env
    observability/            @tc96/observability   logs, traces, auditoria
  auth/                       a família de auth, como fonte
    schemas/                  @tc96/auth-schemas    contract: validadores e o env do navegador (isomórficos)
    config/  api/             @tc96/auth-config, @tc96/auth-api      sdk: Better Auth e o plugin do Elysia, no processo do api
    actions/ hooks/ forms/    @tc96/auth-actions, -hooks, -forms     client: ações, hooks React e os formulários, a UI injetada
  ui/                         @tc96/ui       ui: os componentes COSS e o cn, só os apps importam
  config/                     @tc96/config   kit: o tsconfig compartilhado
  tooling/                    template, agent-docs (runners); package-checks, test-kit (kits)
```

| Kind | Pode importar |
| --- | --- |
| `app` | tudo, menos outro app (entre apps, só `import type`) e runner |
| `domain` | só `contract` (nunca a infra) |
| `infra` | outro `infra` abaixo; `domain` só como tipo, para implementar as portas |
| `contract` | só bibliotecas isomórficas (`zod`) |
| `sdk` | `contract`, `sdk` abaixo na família; `infra` só como tipo |
| `client` | `contract`, `client` abaixo na família |
| `ui` | outro `ui`; só um `app` importa um `ui` |
| `runner` | tudo, menos app e runner; ninguém o importa |
| `kit` | `contract`, `kit`; só em `devDependencies` de quem não é tooling |

A arquitetura, com o mapa do repositório, onde vai cada código novo e o porquê de cada fronteira, tem uma fonte só: [`docs/architecture/overview.md`](docs/architecture/overview.md). O `AGENTS.md` traz os comandos e as regras que valem em todo lugar e aponta o resto; as de pacotes e dependências estão em [`docs/guidelines/packages.md`](docs/guidelines/packages.md), as do template em [`docs/process/template.md`](docs/process/template.md); as de ambiente estão em [`docs/guidelines/env.md`](docs/guidelines/env.md) e as de teste em [`docs/guidelines/testing.md`](docs/guidelines/testing.md).

## As regras que seguram o desenho

- **A dependência aponta para o domínio** (ports and adapters). O domínio declara as portas de que precisa e não importa a infra; a infra implementa as portas e importa só os tipos do domínio; o api compõe os dois. O `bun run lint` barra os sentidos errados: `packages/` importando `apps/` (`MONO-02`), domínio importando infra, infra importando valor do domínio ou a família de auth, import entre famílias, import relativo que sai do workspace.
- **Entre apps, só tipo** (`MONO-03`). O admin importa `type App` do api, e nenhuma linha do servidor vai junto.
- **O contrato é do domínio.** Ele é escrito à mão em `packages/core/<entidade>/src/contract.ts`, com os tipos inferidos ao lado. As tabelas ficam em `@tc96/database`, e o `test/contracts.test.ts` dele falha quando os dois divergem em chave, tipo ou nulidade.
- **O que sai é uma lista explícita** (`DRZ-ZOD-03`, OWASP API3:2023). O schema de resposta do contrato decide as colunas que saem, o store seleciona só essas, e os testes fixam a lista: uma coluna nova não sai até alguém decidir.
- **O banco é de quem faz o deploy.** As migrations ficam em `packages/infra/database/drizzle` e rodam antes do api, uma vez, pelo serviço `migrate` do compose.

## O caminho de um pedido

```
 navegador ─► apps/admin  routes/_authed/users/index.tsx  validateSearch: listUsersQuery
                          │ _authed: beforeLoad → GET /me do api   ✗ sem sessão → /sign-in da web
                          │ loader → server function (valida de novo)
                          │ treaty<App do api>(API_URL, cookie do visitante).users.get({ query })
                          ▼ HTTP
              apps/api  features/users                     permission: user:list     ✗ 401 · ✗ 403
                          │                               valida (listUsersQuery)   ✗ 422
                          │ listUsers(users, { organizationId, ...query })   users: o store que o app.ts montou
                          ▼
              packages/core/users  use-cases              a regra; pede os dados pela porta UsersGateway
                          ▼
              packages/infra/database  stores/users       select só das colunas de userResponse, só dos membros da organização
                          ▼
              Postgres  users  (tabela de @tc96/database)
```

## Comandos

```bash
bun run dev                 # api, admin e web; um só com dev:api, dev:admin, dev:web
bun run dev:mobile          # o app de celular, com o dev de pé
bun run dev:desktop         # o app de computador, com o dev de pé
bun run build               # os três apps; um só com build:api, build:admin, build:web
bun run db:generate         # escreve a migration de uma mudança em packages/infra/database/src/schemas
bun run db:migrate          # aplica as migrations
bun run db:seed             # dados de desenvolvimento (recusa NODE_ENV=production)
bun run test:changed        # antes do pull request: tipos e testes dos workspaces mudados e dos dependentes diretos
bun run check               # tudo, sob demanda: format:check, lint, typecheck, test e test:tooling (a suíte inteira é do CI)
bun run test                # os testes de todos os workspaces fora de packages/tooling; o banco em PGlite
bun run test:tooling        # os kits e os runners
bun run test:e2e            # a suíte de navegador (Playwright sob Bun), fora do gate: veja apps/playwright/README.md
bun run format              # bun fmt
bun run lint                # bun lint e knip: os imports entre workspaces e as dependências não declaradas
```

Tudo em containers, depois do `template:init` (o compose lê o segredo de `apps/api/.env`): `docker compose up -d --build` (api em :3001, admin em :4000). A api do compose roda com `NODE_ENV=development`, sem provedor de e-mail: os links de verificação e de redefinição saem em `docker compose logs api`. Traces no Jaeger: `docker compose up -d jaeger` e http://localhost:16686.

## Acrescentando uma entidade

Exemplo: `projects`.

1. **Domínio:** `packages/core/projects/`, no formato de `tasks` (uma tabela de organização) ou de `users`:
   - `src/contract.ts`: os schemas de cada porta, escritos à mão, com os tipos inferidos ao lado.
   - `src/gateway.ts`: a porta, o que o domínio precisa do banco.
   - `src/rules.ts`: as regras puras, se houver.
   - `src/use-cases.ts`: funções `(porta, input)`.
   - Testes sobre uma porta em memória; o manifesto `{ "family": "projects", "kind": "domain" }`, só com `zod`.
2. **Tabela e store:**
   - `packages/infra/database/src/schemas/projects.ts`, exportada em `src/schemas/index.ts`. Uma tabela de organização usa `tenantTable` (veja o README do pacote). Rode `bun run db:generate`.
   - `src/stores/projects.ts` com `createProjectStore(db)`, que implementa a porta com `import type` do domínio, declarado em `devDependencies`.
   - Testes em `test/stores/` com os use-cases reais, e o contrato em `test/contracts.test.ts`.
3. **api:** `apps/api/src/features/projects/` com `index.ts` e `model.ts`; o `app.ts` monta `createProjectStore(db)` e faz `.use(projectsModule(projects, auth))`.
4. **admin:** `apps/admin/src/features/projects/` e as rotas. O client do api fica na feature que o usa, e vai para `features/core/` quando a terceira feature precisar dele (`REACT-ARCH-08`).
5. Rode `bun install`, acrescente o nome do workspace às listas do `.oxlintrc.json` e feche com `bun run lint` e `bun run test:changed`. A suíte inteira é do CI.
