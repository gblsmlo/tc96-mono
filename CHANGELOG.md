# CHANGELOG do template tc96-mono

A versão mais nova primeiro. Cada versão é uma seção `## <semver> — <data>`, com uma linha por mudança e uma linha `Ação no projeto:` quando o projeto nascido do template precisa portar algo à mão. O major sobe quando uma mudança exige ação do projeto. Um projeto guarda em `.tc96-template.json` a versão de que nasceu, e `bun run template:check` lista as entradas posteriores a ela.

## 6.0.0 — 2026-12-10

- O `@tc96/boundaries` e o `bun run lint:generate` saem. O `bun run lint` (`oxlint && knip`) entra no `bun run check` e no `ci:static`: as regras de import entre workspaces vivem no `.oxlintrc.json` e o knip aponta dependência de terceiros não declarada. Deixam de ser conferidos o manifesto `tc96`, o ciclo no grafo declarado, o catálogo da raiz e a varredura de plataforma do repositório inteiro (ela segue por pacote, em `checkEntries`). O Bun sobe para 1.4.5.
- Ação no projeto: apagar `packages/tooling/boundaries` e a região `[lint]` do `bunfig.toml`, copiar `.oxlintrc.json` e `knip.json`, e acrescentar à mão o nome de cada workspace às listas do `.oxlintrc.json`.

## 5.1.0 — 2026-12-10

- `.specs/` sai do git e entra no `.gitignore`: é o planejamento local de uma funcionalidade e nunca é commitada. As ADRs, a `TEMPLATE.md`, as specs de funcionalidade e o histórico do tc96-core saem do repositório.
- Os documentos e os comentários deixam de citar ADR e caminho de `.specs/`. O `AGENTS.md` passa a recusar número de ADR e ID de spec em comentário.
- `DOCUMENTS` do `@tc96/affected-tests` e o `agent-docs:check` deixam de tratar `.specs/`.
- O `AGENTS.md` da raiz vira índice: comandos, regras gerais e links. Pacotes e dependências vão para `docs/PACKAGES.md`, e o template para `docs/TEMPLATE.md`.
- Cada app e cada família de pacotes ganha um `AGENTS.md` de escopo, com as regras que só valem ali. O antigo `apps/api/AGENTS.md` vira `apps/api/README.md`.
- `docs/AUTH.md` sai: cada seção vai para o `AGENTS.md` do escopo onde o código mora (`packages/auth`, `apps/api`, `apps/web/src/features/auth`, `apps/admin/src/features/auth`).
- `test-cases/` perde a coluna `Origin`; um cenário sem critério escrito leva a tag `proposed`.
- O `agent-docs:check` confere os links de todo `AGENTS.md` e falha acima do teto de palavras (600 na raiz, 500 nos demais).

## 5.0.0 — 2026-12-10

- A revisão por agente sai do template. Somem `.github/agent-review/`, `.github/workflows/agent-review.yml`, os eventos `pr-labeled-review-*.json` e os comandos `ci:review` e `ci:review-labels`.
- Ação no projeto: apagar esses arquivos e comandos, se o projeto os copiou, e remover o secret `CLAUDE_CODE_OAUTH_TOKEN` quando ele só servia a esse workflow.

## 4.2.0 — 2026-12-10

- `bun run env:copy` copia cada `.env.example` da árvore para o `.env` ao lado (api, admin, web, playwright e o banco), sem sobrescrever um `.env` existente, e gera o `BETTER_AUTH_SECRET` da api quando o exemplo não traz um segredo próprio.
- As regras de env saem do `AGENTS.md` para `docs/ENV.md`. O `AGENTS.md` fica com a referência por seção.
- As regras de teste passam a ter uma fonte só, `docs/TESTING.md`. A seção "Tests" do `AGENTS.md` só aponta. O catálogo em `test-cases/` deixa de repetir onde o teste mora e como o filtro roda.

## 4.1.0 — 2026-12-05

- `bun run test:e2e:scope <escopo> [--deps] [--list]` roda os specs de uma pasta de `apps/playwright/src/e2e`, com o filtro terminado em `/`, o `bun fmt --check` da pasta e uma tabela de tempo, arquivos, testes, aprovados, falhas e pulados lida do relatório JSON do Playwright. `apps/playwright/scopes.json` guarda só os dependentes de cada escopo, e o `test/test-scope.test.ts` prova o mapa.

## 4.0.1 — 2026-12-05

- `docs/ARCHITECTURE.md` passa a ser a fonte única da arquitetura: recebe do `AGENTS.md` o mapa do repositório, a matriz dos kinds, as plataformas e "onde vai um código novo", ganha a anatomia de feature de cliente (com `features/auth` como referência) e a ponte com as skills `/tc96:arch-monorepo` e `/tc96:arch-app`, e corrige os caminhos das rotas do admin. O `AGENTS.md` só aponta para ele e guarda o operacional; os prompts de revisão por agente leem a arquitetura dali.
- `AGENTS.md` e `docs/ARCHITECTURE.md` deixam de citar o `check.yml`, que saiu na 2.2.0: o CI é o `ci.yml`, com o plano por mudança e o `ci-ok`.
- `docs/CI.md` define o que pretendemos do CI (uma porta só, o plano por mudança, o mesmo comando na máquina, o caro só sob demanda) e as lacunas de hoje; o `AGENTS.md` aponta para ele.

## 4.0.0 — 2026-12-05

- Admin: toda chamada ao api pelo `createApiClient` passa pelo `upstreamFetch`, com o timeout de 10 s (`UPSTREAM_TIMEOUT_MS`). Um api lento ou fora do ar vira a página de erro da rota em vez de prender o loader. O `upstream.ts` sai de `features/auth/api/` para `src/server/`, porque users e tasks também o usam.
- `@tc96/auth-actions` não exporta mais `signOutThroughProxy`: o admin sai pela server function `signOutFn` desde a 3.0.0, e nada mais o chamava.
- Ação no projeto: passar `fetcher: upstreamFetch()` ao `treaty` do `createApiClient` do admin. Quem ainda usa `signOutThroughProxy` mantém a própria cópia ou migra para uma server function de sign-out.

## 3.0.0 — 2026-12-05

- A suíte de navegador sai de `packages/tooling/e2e` para `apps/playwright`, com o nome `@tc96/playwright` (ADR-0012). O kind continua `runner`; o `test/` dela passa a rodar em `bun run test`. Os specs ficam em `src/e2e/<capacidade>/`.
- Admin: cada feature separa `server/` (as server functions, a única porta do navegador para o servidor do admin, que validam a entrada) de `api/` (as funções que chamam o `apps/api`). O sign-out vira a server function `signOutFn`, que encerra a sessão no api e repassa o `Set-Cookie`; sai a rota `/api/auth/*` do admin e o `proxyAuthRequest` dela.
- Admin: as rotas privadas usam a forma de pasta (`_authed/route.tsx`, `tasks/index.tsx`, `tasks/$id.tsx`), e `test/routes.test.ts` falha para um nome com ponto. As palavras de cada capacidade vão para `features/<c>/vocabulary.ts`; o `config/vocabulary.ts` guarda só as que layouts e features dividem. Entram a `SessionErrorPage` e o `SessionAccount`.
- `test-cases/<área>/<feature>.md`: os cenários que precisam ser verdade, cada um com a prova, e o comando de cada camada no README.
- Ação no projeto:
  - `git mv packages/tooling/e2e apps/playwright`, trocar `@tc96/e2e` por `@tc96/playwright` no manifesto e nos scripts da raiz, corrigir os caminhos até a raiz em `src/global-setup.ts` e `src/web-servers.ts` (um nível a menos), mover o `.env` da suíte e os caminhos de artefato do `.github/workflows/e2e.yml`.
  - No admin, trocar o proxy `/api/auth/*` pelo `signOutFn`, separar `server/` de `api/` em cada feature e renomear as rotas de `_authed/` para a forma de pasta.
  - Por último, `bun install`, `bun run lint:generate` e `bun run check`.

## 2.3.0 — 2026-12-03

- Review por agente com label: `review:code`, `review:backend`, `review:frontend`, `review:tests` (Sonnet 5.5), `review:security` e `review:deep` (Opus 5.5). O label roda a revisão uma vez e sai; uma revisão com caminhos só roda quando a mudança os toca. `bun run ci:review` decide, `bun run ci:review-labels` cria os labels; os tipos ficam em `.github/agent-review/reviews.json` e os prompts em `.github/agent-review/prompts/`.
- Ação no projeto: copiar `.github/agent-review/` e `.github/workflows/agent-review.yml`, ajustar os caminhos e os prompts às regras do projeto, cadastrar o secret `CLAUDE_CODE_OAUTH_TOKEN`, rodar `bun run ci:review-labels` e remover o workflow de review que rodava a cada push.

## 2.2.0 — 2026-12-03

- CI por plano: `bun run ci:plan` (modo novo de `@tc96/affected-tests`) decide os jobs de cada mudança, e `.github/workflows/ci.yml` roda `static`, `typecheck`, `unit` (afetados no PR, todos em `main`), `env-leak` e `workflows` em paralelo, com `ci-ok` como único check obrigatório. `bun run ci:local` roda o mesmo plano na máquina. Sai `.github/workflows/check.yml`.
- Os workflows fixam as actions por SHA, usam `persist-credentials: false` e a composite action `.github/actions/setup` (Bun do `packageManager`, cache, `bun install --frozen-lockfile`); `actionlint` e `zizmor` passam no job `workflows`.
- Ação no projeto: copiar `.github/ci/`, `.github/actions/setup/`, `.github/workflows/ci.yml` e os scripts `ci:*` do `package.json`; listar em `.github/ci/plan.json` os jobs do projeto (por exemplo `db` para migrações e integração) com um script `ci:<job>` para cada; marcar `ci-ok` como check obrigatório no lugar do anterior.

## 2.1.0 — 2026-11-29

- `@tc96/affected-tests`: `bun run test:affected` roda só os testes dos workspaces que a mudança toca e dos que dependem deles (`bun run --parallel --no-exit-on-error --filter '...<workspace>' test`), contra `main` ou `--base <ref>`. Os workspaces cujos testes leem o repositório inteiro entram sempre, sem os dependentes; um documento da raiz sozinho não roda nada; um arquivo de configuração da raiz roda todos. Não substitui `bun run check`.

## 2.0.0 — 2026-11-28

- Ports and adapters (ADR-0011): o domínio declara as portas (`src/gateway.ts`), as regras puras (`src/rules.ts`) e os casos de uso (`src/use-cases.ts`, no formato `(porta, input)`), e não importa mais a infra. Os stores de `@tc96/database/stores` (`createUserStore`, `createTaskStore`) implementam as portas, e o `apps/api/src/app.ts` os monta e entrega aos módulos. Saem `repository.ts` e os `service.ts` do api; nenhum módulo abre transação ou chama `withOrganization`.
- O contrato do domínio passa a ser escrito à mão; saem os schemas do drizzle-zod de `@tc96/database/schemas` e a dependência `drizzle-zod`. `test/contracts.test.ts` do database falha quando contrato e tabela divergem em chave, tipo ou nulidade, ou quando a tabela ganha uma coluna sem decisão.
- `@tc96/boundaries`: `domain` só importa `contract`; `infra` importa um `domain` só com `import type`, em `devDependencies`; um teste de infra pode compor o domínio; o B4 passa a ler `devDependencies`.
- Os testes com banco de `users` vão para `packages/infra/database/test/stores/`, com os casos de uso reais; um teste novo prova o `for update` em ordem de `members.id` pelo SQL capturado. O domínio testa as regras e os casos de uso sem banco.
- `@tc96/activity` e `@tc96/jobs` seguem a ADR-0011: contrato à mão, portas em `src/gateway.ts`, casos de uso `(porta, input)`, e os stores `createActivityStore` e `createJobStore` em `@tc96/database/stores`. As migrations de tasks passam a `0006` e `0007`, depois das de activity e jobs.
- `tasks` (TASKS-01): a capacidade de tasks da organização, o domínio de referência para uma tabela de tenant. Inclui o recurso `task` (todo papel), as rotas `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, a página `/tasks` do admin e o `managesSomething` do `@tc96/auth-config` ignorando `task`.
- O api agrupa o código por capacidade em `src/features/<c>/`, como os clientes (era `src/modules/`), com o mesmo vocabulário. Entra `GET /tasks/:id`, com `task:read`.
- Estrutura de cliente, na web e no admin: a rota só monta a página; `features/<c>/pages/` tem uma página por estado (a lista, uma, a vazia, a de erro), e cada página envolve um layout; o layout provê um store (zustand) por contexto, lido com `useWorkspace(seletor)`; `config/` guarda `constants.ts`, `vocabulary.ts` e, no admin, `navigation.ts`; `hooks/` guarda o que não conhece capacidade. O `WorkspaceLayout` e o `WorkspaceProvider` moram em `@tc96/ui/layouts`, e cada app tem um layout fino que os envolve. O admin ganha um shell na rota `_authed` e a tela `/tasks/$id`; a web ganha `/tasks` e `/tasks/detail?id=`.
- `docs/ARCHITECTURE.md` define a arquitetura e `docs/TESTING.md`, onde mora cada teste, o alvo, a regressão e o que rodar. O `AGENTS.md` ganha a regra de comentários: JSDoc com a definição da feature, nada de comentário simples entre propriedades, nenhum código de catálogo de fora.
- Ação no projeto: portar a ADR-0011 em cada domínio do projeto.
  - Escrever o contrato à mão, a partir dos schemas que ele derivava.
  - Mover o SQL do `repository.ts` para um store em `@tc96/database/src/stores/`, que implementa uma porta nova em `src/gateway.ts`.
  - Passar as regras para `src/rules.ts` e as funções para `src/use-cases.ts`, com a porta como primeiro argumento.
  - No api, montar o store no `app.ts` e passá-lo ao módulo no lugar do `db`, e apagar o `service.ts`.
  - Renomear `apps/api/src/modules/` para `src/features/`. Nos clientes, a estrutura de páginas, layouts e `config/` é opcional: adote quando a tela for mexida.
  - Tirar `drizzle-zod` do database, mover os testes com banco do domínio para `test/stores/` do database e copiar `test/contracts.test.ts`.
  - Por último, `bun install`, `bun run lint:generate` e `bun run check`. O tasks é opcional: porte se o produto quiser a capacidade.

## 1.1.0 — 2026-11-24

- Pacotes vindos do lemind, sem domínio jurídico (PKG-01): `@tc96/helpers`, `@tc96/vocabulary`, `@tc96/resend`, `@tc96/storage` e `@tc96/ai` em `packages/infra`; `@tc96/env-leak-check`, `@tc96/dev-proxy` e `@tc96/lint-rules` em `packages/tooling`.
- Domínios `@tc96/activity` (trilha de atividade por registro) e `@tc96/jobs` (fila de tarefas no Postgres), com as tabelas de tenant `activity_events` e `jobs` e as migrations `0004` e `0005`.
- O admin tem o TanStack Query: um `QueryClient` por router, no contexto das rotas, com a integração SSR do TanStack Router.
- `@opentelemetry/api` e `@opentelemetry/sdk-trace` passam para o catálogo da raiz.

## 1.0.0 — 2026-11-24

- As páginas de auth da web (`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`) renderizam os blocos de auth do tc96-ui (`Login6`, `Signup6`, `ForgotPassword6`, `ResetPassword6` em `packages/ui/src/blocks`), com `components.json` na raiz para o `@tc96/cli`, e chamam `@tc96/auth-actions` direto. Sai o pacote `@tc96/auth-forms`.
- O destino depois do login sai da URL: a web não lê nem escreve `?redirect=`, vai sempre para a home do admin, e o admin guarda a página pedida num cookie próprio (`HttpOnly`, `SameSite=Lax`, 10 minutos) que a home lê uma vez. O nome do cookie vem da nova variável obrigatória `RETURN_TO_COOKIE_NAME` do admin. Todas as páginas de auth mandam `no-referrer`, e o login navega uma vez só (#93).
- O api serve o documento OpenAPI em `GET /openapi/json` e a referência Scalar em `GET /openapi`.
- O `Button` usa `outline-hidden` no lugar de `outline-none`: o foco continua visível em forced colors.
- Ação no projeto: defina `RETURN_TO_COOKIE_NAME` no `.env` do admin (e em cada ambiente de deploy) com um nome do projeto, como `acme_return_to`, nunca o `tc96_return_to` do exemplo: dois apps nascidos do template no mesmo host leriam o cookie um do outro, e sem a variável o admin não sobe. Porte também as páginas de auth, o cookie de retorno e a remoção do `@tc96/auth-forms` se o projeto ainda usa o fluxo antigo.

## 0.2.0 — 2026-11-14

- Exemplo de formulário de referência em `/form-example` (`apps/web/src/features/form-example`): TanStack Form com um schema Zod como fonte única das regras (tipo por `z.infer`), objeto aninhado, lista de endereços, validação assíncrona no blur e componentes `@tc96/ui`. Sai a demo `/signup` (`features/signup`), que colidia com o `/sign-up` de auth.
- ADR-0007 e ADR-0008 aceitas; o histórico do tc96-core (features CORE-01 a CORE-04) fica em `.specs/history/tc96-core/`.
- Ação no projeto: nenhuma obrigatória; para trocar a demo antiga pelo exemplo novo, porte `features/form-example` e a página `form-example.astro`, e apague `features/signup` e `signup.astro`.

## 0.1.1 — 2026-11-14

- `bun run template:check` lê o `CHANGELOG.md` do template pela API de conteúdo do GitHub e se autentica com `GITHUB_TOKEN`, `GH_TOKEN` ou o token do `gh`: com o template privado, o endereço `raw.githubusercontent.com` sem token respondia 404. O token só vai para hosts do GitHub.

## 0.1.0 — 2026-11-14

- Versão de nascimento do template (TPL-01, ADR-0007 e ADR-0008). A família de auth e o tooling foram copiados do tc96-core, branch `feat/core-architecture`, commit `bed02db`.
- Fase 1: os seis pacotes de auth entram como fonte em `packages/auth/*` (`@tc96/auth-schemas`, `-config`, `-api`, `-actions`, `-hooks`, `-forms`); saem `vendor/tc96-core`, os `overrides` e a fachada `@tc96/core-server`; entram a T48 (`hooks` sem `schemas`) e a T49 (`authClientEnv` em `@tc96/auth-schemas/env`) da CORE-04.
- Fase 2: as seis tabelas de auth viram tabelas drizzle comuns em `@tc96/database` (`src/schemas/auth.ts`), com a mesma DDL; `@tc96/auth-schemas` fica só com `./validators` e `./env`.
- Fase 3: o Bun como runtime e toolkit (`bun fmt`, `bun test`, `bun run --filter`); sai o Vite+, e o admin e a web usam o `vite` original; todo workspace declara o manifesto `tc96` com os nove kinds, e o `@tc96/boundaries` prova as regras de dependência como teste.
- Fase 4: `bun run template:init <escopo>` inicia um projeto a partir do template, e `bun run template:check` é o check de drift contra este CHANGELOG.
