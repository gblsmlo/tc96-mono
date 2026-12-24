# Docs index

Start here. Find the project's column, then the row of what you are about to
decide: the cell is the doc that governs it.

## Project profile

<!-- Fill in once. It tells which column applies. -->

| Question | Answer |
|---|---|
| Single app, or monorepo with workspaces? | ... |
| Code grouped by feature or capability? | ... |
| Does a client app act as a BFF in front of the API? | ... |

## Decision matrix

Paths are relative to `docs/` unless they start with `/`. A dash means the
decision does not exist in that architecture. The foundations in force and
their versions: `foundations/README.md`.

| Deciding… | Single app | Monorepo, feature-based | Monorepo + BFF |
|---|---|---|---|
| layers, direction, boundaries | `/ARCHITECTURE.md` | `/ARCHITECTURE.md` | `/ARCHITECTURE.md` |
| what a rule means, and why | `foundations/` | `foundations/` | `foundations/` |
| what a word means | `foundations/glossary.md` | `foundations/glossary.md` | `foundations/glossary.md` |
| how a tool applies a rule | `stack/` | `stack/` | `stack/` |
| versions of the runtime, tools and libraries; compiler options | `REQUIREMENTS.md` | `REQUIREMENTS.md` | `REQUIREMENTS.md` |
| apps, packages and folders | — | `STRUCTURE.md` | `STRUCTURE.md` |
| which capability owns a change | — | `capabilities/README.md` | `capabilities/README.md` |
| what one capability owns, exports and reaches | — | `capabilities/<c>.md` | `capabilities/<c>.md` |
| what a feature must do, and its proof | `specs/<feature>.md` | `specs/<c>/<feature>.md` | `specs/<c>/<feature>.md` |
| where frontend code goes | `FRONTEND.md` | `FRONTEND.md` | `FRONTEND.md` |
| where backend code goes | `BACKEND.md` | `STRUCTURE.md` | `STRUCTURE.md` |
| how data flows, the contract, optimistic writes | `foundations/data-flow.md` | `foundations/data-flow.md`, `foundations/data-flow-monorepo.md` | `foundations/data-flow.md`, `foundations/data-flow-monorepo.md`, `foundations/data-flow-bff.md` |
| where a schema lives and what derives from it | `foundations/schema-first.md` | `foundations/schema-first.md` | `foundations/schema-first.md` |
| where server-side data lives, migrations, retention | `DATA.md` | `DATA.md` | `DATA.md` |
| where a piece of client state is kept | `STORAGE.md` | `STORAGE.md` | `STORAGE.md` |
| the level of a test and where it lives | `TESTING.md` | `TESTING.md` | `TESTING.md` |
| which stories a component has | `STORYBOOK.md` | `STORYBOOK.md` | `STORYBOOK.md` |
| a security control | `SECURITY.md` | `SECURITY.md` | `SECURITY.md` |
| a reliability practice | `RELIABILITY.md` | `RELIABILITY.md` | `RELIABILITY.md` |
| environments, config, deploy, rollback, flags | `OPERATIONS.md` | `OPERATIONS.md` | `OPERATIONS.md` |
| the accessibility target | `foundations/accessibility.md` | `foundations/accessibility.md` | `foundations/accessibility.md` |
| a performance budget | `OPERATIONS.md`, `foundations/performance.md` | `OPERATIONS.md`, `foundations/performance.md` | `OPERATIONS.md`, `foundations/performance.md` |
| how healthy an area is | `QUALITY_SCORE.md` | `QUALITY_SCORE.md` | `QUALITY_SCORE.md` |
| how a doc, description or error message is written | `foundations/writing.md` | `foundations/writing.md` | `foundations/writing.md` |
| a choice that changes how the project is built | `decisions/` | `decisions/` | `decisions/` |

## Documentos do projeto

Os documentos que o projeto já tinha antes do harness tc96, com o que cada um
responde. Cada um passa para o mapa do template que cobre o mesmo assunto na
fase de migração indicada em [decisions/0016](decisions/0016-adopt-tc96-harness.md).

| Documento | Responde |
| --- | --- |
| [product/vision.md](product/vision.md) | O que o scaffold é, para quem, o que ele não é, a baseline que todo projeto herda |
| [naming.md](naming.md) | Os nomes do template e o que troca quando um projeto nasce |
| [architecture/overview.md](architecture/overview.md) | Mapa do repositório, kinds, manifesto `tc96`, onde vai um código novo, anatomia de feature |
| [architecture/decisions/](architecture/decisions/) | ADRs: por que cada escolha estrutural foi feita |
| [guidelines/testing.md](guidelines/testing.md) | Onde cada teste mora, o que cada camada prova, o que rodar |
| [guidelines/ci.md](guidelines/ci.md) | O que o CI prova e quando |
| [guidelines/env.md](guidelines/env.md) | Onde fica cada `.env`, como nasce, a precedência, como o código lê |
| [guidelines/packages.md](guidelines/packages.md) | Um pacote novo, entradas fixadas, catalog, peers |
| [process/waves.md](process/waves.md) | Como roda uma wave, da spec ao feedback |
| [process/audit.md](process/audit.md) | O protocolo da auditoria independente e o modelo do relatório |
| [process/template.md](process/template.md) | `template:init`, `template:check`, `CHANGELOG.md`, `.tc96-template.json` |
| [waves/foundation/README.md](waves/foundation/README.md) | O histórico e o roteiro da fase Foundation, com o status de cada wave |
| [waves/foundation/feedback.md](waves/foundation/feedback.md) | O feedback do dono, uma entrada por wave |
| `audits/` | Relatórios de auditoria, escritos pelos auditores (`W<n>-audit-<k>.md`) |

Os cenários que precisam ser verdade, cada um com a sua prova, ficam fora de `docs/`, em [`test-cases/`](../test-cases/README.md).

## Status das ADRs

As ADRs saíram do repositório na versão 5.1.0 e voltaram aqui com o texto de quando saíram (commit `d630ac1^`). Os caminhos `.specs/...` que elas citam são históricos e não existem mais. A coluna "A rever" aponta o que uma versão posterior do [`CHANGELOG.md`](../CHANGELOG.md) mudou sem que a ADR fosse atualizada.

| ADR | Título | Status | A rever |
| --- | --- | --- | --- |
| [0001](architecture/decisions/0001-core-packages-as-npm-dependencies.md) | Pacotes do tc96-core como dependências npm | Superseded pela 0007 | — |
| [0002](architecture/decisions/0002-auth-tables-as-consumer-adopted-factory.md) | Tabelas de auth como fábrica adotada pelo consumidor | Superseded pela 0007 | — |
| [0003](architecture/decisions/0003-auth-package-family-forms-are-core.md) | Auth como família de seis pacotes | Accepted | `packages/auth/forms` não tem mais código; a issue #167 pede a família com subpaths |
| [0004](architecture/decisions/0004-native-bun-toolchain-rules-as-tests.md) | Tooling nativo do Bun, regras de fronteira como testes | Accepted | 6.0.0: as regras de import passaram ao `.oxlintrc.json` |
| [0005](architecture/decisions/0005-core-server-facade.md) | Fachada `@tc96/core-server` | Superseded pela 0007 | — |
| [0006](architecture/decisions/0006-monorepo-kinds-manifest-and-tooling.md) | Família, kind e plataforma no manifesto `tc96` | Accepted | 6.0.0: o `@tc96/boundaries` saiu e o manifesto deixou de ser conferido |
| [0007](architecture/decisions/0007-tc96-mono-as-kickoff-template.md) | O tc96-mono como template que cada projeto copia e possui | Accepted | A regra de portar atualizações para os projetos (ver [W12](waves/foundation/W12-init-ready.md)) |
| [0008](architecture/decisions/0008-bun-runtime-and-toolkit-in-the-template.md) | Bun como runtime e toolkit | Accepted | — |
| [0009](architecture/decisions/0009-react-rules-without-bun-lint.md) | Regras de hooks do React sem `bun lint` | Accepted | 6.0.0: o `oxlint` entrou no `bun run lint` |
| [0010](architecture/decisions/0010-shared-dependencies-in-the-root-catalog.md) | Dependências compartilhadas no `catalog` da raiz | Accepted | 6.0.0: o catálogo deixou de ser conferido por teste |
| [0011](architecture/decisions/0011-domain-ports-infra-adapters.md) | O domínio declara portas, a infra as implementa | Accepted | — |
| [0012](architecture/decisions/0012-browser-suite-in-apps.md) | A suíte de navegador em `apps/playwright` | Accepted | O caminho dos specs foi trocado pela 0013 |
| [0013](architecture/decisions/0013-browser-specs-by-capability.md) | Specs de navegador em `src/<capacidade>/` | Accepted | — |
| [0015](architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md) | Workspace é o `team` do Better Auth, e o admin da plataforma vem do plugin `admin` | Proposed | — |
| [0016](decisions/0016-adopt-tc96-harness.md) | Adotar o harness tc96: mapas, foundations e stack projetados | Proposed | — |
| [0017](decisions/0017-lint-with-bun-lint.md) | O lint roda com `bun lint`, não com `oxlint` | Accepted | — |
| [0018](decisions/0018-stack-review-without-critical.md) | Revisão do stack sem achado crítico | Accepted | — |
| [0019](decisions/0019-moon-as-task-runner.md) | O moon é o responsável pelas tarefas | Accepted | A consequência do `bun.lock` na máquina, trocada pela 0021 |
| [0020](decisions/0020-optional-native-apps.md) | Mobile em React Native e desktop em Tauri, opcionais por projeto | Accepted | — |
| [0021](decisions/0021-local-checks-follow-the-change.md) | A entrega confere na máquina só o que mudou | Accepted | — |

Uma ADR `Accepted` não é editada: uma decisão nova entra como ADR nova, que diz qual substitui. Nenhuma wave começa antes de as ADRs de que depende estarem `Accepted` pelo dono.

## Precedence, adding a doc, changing a foundation

[README.md](README.md), §§ 3–5.
