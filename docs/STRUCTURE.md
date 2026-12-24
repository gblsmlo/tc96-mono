# Project structure and organization

Status: verified · Applies to: monorepo, feature-based

Os apps, os pacotes e as pastas deste repositório. O desenho, os kinds e o que
cada um importa estão em [architecture/overview.md](architecture/overview.md)
(§ 2.1, o mapa; § 4, os kinds), que é a fonte da arquitetura. Esta página lista
o que existe e onde o repositório se afasta do template tc96.

Capacidades e as arestas entre elas:
[capabilities/README.md](capabilities/README.md).

## Folder and file conventions

### Top-level folders

| Folder | Holds |
|---|---|
| `apps/` | o que roda: os três apps e a suíte de navegador |
| `packages/` | o que é consumido: capacidades, a família de auth, infra, ui, config e tooling |
| `docs/` | mapas, decisões, foundations e guias deste repositório |
| `test-cases/` | os cenários de teste por capacidade e a prova de cada um |

### Top-level files

| File | Holds |
|---|---|
| `AGENTS.md` | comandos, convenções e fronteiras para agentes |
| `CLAUDE.md` | `@AGENTS.md`, para o Claude Code ler o mesmo arquivo |
| `ARCHITECTURE.md` | camadas, IDs de regra, verificação e decisões em vigor |
| `package.json` | workspaces, scripts compartilhados e o `catalog` de dependências |
| `bunfig.toml` | a configuração do Bun, com o `[fmt]` do `bun fmt` |
| `.oxlintrc.json` | as regras do `bun lint`, entre elas as de import entre kinds |
| `knip.json` | a configuração do knip, a segunda metade do `lint` |
| `lefthook.yml` | os hooks do git, vindos de `@tc96/ci-kit` |
| `docker-compose.yml` | o Postgres local |

### Apps

Cada pasta de `apps/` é um processo que sobe ou a suíte que exercita os outros.

| App | Kind | Objective | Used by | Capabilities it exposes | AGENTS.md |
|---|---|---|---|---|---|
| `apps/web` | client (Astro, ilhas React) | site público: as páginas de auth e as telas de tasks | quem usa o produto | tasks, auth | [apps/web/AGENTS.md](../apps/web/AGENTS.md) |
| `apps/admin` | client (TanStack Start) | back office: membros, tasks, organização, workspaces, plataforma | operadores | users, tasks, auth | [apps/admin/AGENTS.md](../apps/admin/AGENTS.md) |
| `apps/api` | server (Elysia) | regras de negócio e dados por HTTP; a raiz de composição | `apps/web`, `apps/admin` | users, tasks, auth; activity e jobs só por dentro, sem rota | [apps/api/AGENTS.md](../apps/api/AGENTS.md) |
| `apps/mobile` (opcional) | client (Expo, React Native) | o app de celular: login e a lista de tasks | quem usa o produto, em iOS e Android | tasks, auth | [apps/mobile/AGENTS.md](../apps/mobile/AGENTS.md) |
| `apps/desktop` (opcional) | client (Tauri, Rust) | uma janela com o admin publicado | operadores, em Windows, macOS e Linux | nenhuma própria; as do admin | [apps/desktop/AGENTS.md](../apps/desktop/AGENTS.md) |
| `apps/playwright` | tooling (runner) | a suíte de navegador sobre os três apps, num banco só seu | o time e a CI | nenhuma; ela dirige `apps/web`, `apps/admin` e `apps/api` | [apps/playwright/AGENTS.md](../apps/playwright/AGENTS.md) |

Dentro de um app servidor: [Feature Architecture § 8.1](foundations/feature-architecture.md#81-server-app-appsapi-appsworker);
a rota e o mapa de recusas: [Data Flow, monorepo § 5](foundations/data-flow-monorepo.md#5-the-api-route-and-its-refusal-map).
Dentro de um app cliente: [FRONTEND.md](FRONTEND.md).

### Packages

Cada pasta de `packages/` é um workspace, agrupado pela camada. O `tc96.kind`
do `package.json` diz o kind ([architecture/overview.md § 4](architecture/overview.md#4-kinds-e-direção-das-dependências)).

| Package | Path | Type | Objective | Used by | AGENTS.md |
|---|---|---|---|---|---|
| **Domain** | | | | | |
| `@tc96/users` | `packages/core/users` | capability (domain) | os membros de uma organização: contrato, portas, regras e casos de uso | `apps/api`, `apps/admin` (contrato) | [packages/core/AGENTS.md](../packages/core/AGENTS.md) |
| `@tc96/tasks` | `packages/core/tasks` | capability (domain) | as tasks da organização | `apps/api`, `apps/admin`, `apps/web` (contrato) | [packages/core/AGENTS.md](../packages/core/AGENTS.md) |
| `@tc96/activity` | `packages/core/activity` | capability (domain) | a trilha append-only do que aconteceu com cada registro | `apps/api` | [packages/core/AGENTS.md](../packages/core/AGENTS.md) |
| `@tc96/jobs` | `packages/core/jobs` | capability (domain) | a fila de jobs no Postgres | `apps/api` | [packages/core/AGENTS.md](../packages/core/AGENTS.md) |
| **Auth** | | | | | |
| `@tc96/auth-schemas` | `packages/auth/schemas` | contract | as regras de sign-in, sign-up e reset, o env do cliente, papéis e permissões | todos os de auth, os apps | [packages/auth/AGENTS.md](../packages/auth/AGENTS.md) |
| `@tc96/auth-config` | `packages/auth/config` | sdk | `createAuth`, `authEnv` e o controle de acesso do Better Auth | `apps/api` | [packages/auth/AGENTS.md](../packages/auth/AGENTS.md) |
| `@tc96/auth-api` | `packages/auth/api` | sdk | o `authPlugin` e a política de origem do Elysia | `apps/api` | [packages/auth/AGENTS.md](../packages/auth/AGENTS.md) |
| `@tc96/auth-actions` | `packages/auth/actions` | client | entrar, cadastrar, sair e redefinir a senha, no navegador e no servidor do app | `apps/web`, `apps/admin` | [packages/auth/AGENTS.md](../packages/auth/AGENTS.md) |
| `@tc96/auth-hooks` | `packages/auth/hooks` | client | o client do Better Auth e os hooks React | `apps/web`, `apps/admin` | [packages/auth/AGENTS.md](../packages/auth/AGENTS.md) |
| **Infrastructure** | | | | | |
| `@tc96/database` | `packages/infra/database` | store (infra) | tabelas, stores que implementam as portas, migrations, seeds e o client | `apps/api` | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/resend` | `packages/infra/resend` | provider (infra) | o client do Resend sobre `fetch` | `apps/api` | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/storage` | `packages/infra/storage` | provider (infra) | o client do Cloudflare R2 sobre `Bun.S3Client` | `apps/api` | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/ai` | `packages/infra/ai` | provider (infra) | o gateway de modelos sobre o AI SDK | `apps/api` | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/observability` | `packages/infra/observability` | infra | logs, traces e auditoria | `apps/api` | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| **Generic** | | | | | |
| `@tc96/env` | `packages/infra/env` | generic (infra) | `createEnv` e as formas de env | os apps | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/helpers` | `packages/infra/helpers` | generic (infra) | funções puras, importadas por arquivo | qualquer app ou pacote | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/vocabulary` | `packages/infra/vocabulary` | generic (infra) | os textos pt-BR de datas e prazos | qualquer app ou pacote | [packages/infra/AGENTS.md](../packages/infra/AGENTS.md) |
| `@tc96/ui` | `packages/ui` | generic (ui) | o kit de componentes | `apps/web`, `apps/admin` | [packages/ui/AGENTS.md](../packages/ui/AGENTS.md) |
| `@tc96/config` | `packages/config` | kit | o tsconfig compartilhado | todo workspace | — |
| **Tooling** | | | | | |
| `@tc96/agent-docs` | `packages/tooling/agent-docs` | runner | `agent-docs:check`: o teto de palavras e os links | a CI, o pre-commit | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/dev-proxy` | `packages/tooling/dev-proxy` | runner | o layout de hosts da produção em `tc96.localhost` | o dev local | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/env-leak-check` | `packages/tooling/env-leak-check` | runner | falha se uma variável de servidor chega ao bundle do navegador | a CI | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/hooks` | `packages/tooling/hooks` | runner | `test:changed`, e guarda `@tc96/ci-kit` e `lefthook` | a entrega, os hooks do git | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/lint-rules` | `packages/tooling/lint-rules` | kit | o plugin oxlint das regras do repositório | `bun lint` | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/package-checks` | `packages/tooling/package-checks` | kit | o leitor do manifesto `tc96` e as varreduras de import | os testes de entrada dos workspaces | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/template` | `packages/tooling/template` | runner | `template:init` e `template:check` | quem inicia um projeto | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |
| `@tc96/test-kit` | `packages/tooling/test-kit` | kit | `createPgliteDb` e os preloads de teste | os testes | [packages/tooling/AGENTS.md](../packages/tooling/AGENTS.md) |

### Folders inside an app or a package

| Folder | Rule (foundation) | This repository |
|---|---|---|
| `apps/` and `packages/` | [§ 7, "The tree"](foundations/feature-architecture.md#the-tree) | sem `packages/shell`; os genéricos (`env`, `helpers`, `vocabulary`) moram em `packages/infra/`; a família de auth em `packages/auth/*`; o tooling em `packages/tooling/*` ([overview § 2.1](architecture/overview.md#21-o-mapa-do-repositório)) |
| `packages/core/<c>` | [§ 7, "A capability package"](foundations/feature-architecture.md#a-capability-package) | `src/contract.ts` escrito à mão (o `./contract` do `exports`), portas e casos de uso; só importa `zod` ([overview § 5](architecture/overview.md#5-o-domínio-por-dentro)) |
| server app `src/` | [§ 8.1](foundations/feature-architecture.md#81-server-app-appsapi-appsworker) | `features/<c>/` por capacidade ([overview § 7.1](architecture/overview.md#71-api)) |
| client app `src/` | [§ 8.2](foundations/feature-architecture.md#82-client-app-appsweb-appsadmin) | admin: `src/routes/` (TanStack Router) e `features/<c>/` com `functions/`, `lib/`, `components/`, `route/` ([overview § 7.4](architecture/overview.md#74-admin)); web: `src/pages/` (Astro) e `features/<c>/` ([overview § 7.5](architecture/overview.md#75-web)) |
| the rest | [§ 17](foundations/feature-architecture-example.md#17-the-documented-folder-trees) | como a árvore governante |

## Decisions in force

| Decision this repository owns | Where it is recorded |
|---|---|
| A arquitetura, os kinds e a direção dos imports | [architecture/overview.md](architecture/overview.md) |
| As decisões numeradas | [decisions/README.md](decisions/README.md) |
