# 0016. Adotar o harness tc96: mapas, foundations e stack projetados

Status: proposed · Date: 2026-12-20 · Supersedes: — · Superseded by: —

## Context

O tc96-mono nasceu antes do harness tc96 (`gblsmlo/tc96-claude`) e não tinha
os arquivos que um monorepo novo recebe dele: `CLAUDE.md`,
`.claude/settings.json`, as foundations e os stack guides projetados em
`docs/`, e os mapas (`ARCHITECTURE.md`, `docs/STRUCTURE.md`,
`docs/REQUIREMENTS.md`, o catálogo de capabilities). A auditoria da skill
`project-audit` (plugin tc96 0.18.0) deu nível L0: faltavam 43 arquivos do
template, o `AGENTS.md` não tinha as seções Boundaries, Which source wins e
References, e o índice do projeto ocupava `docs/README.md`, onde o template
projeta o índice da documentação.

O harness migra um projeto existente em fases, da menor para a maior mudança
no código: docs, tooling, stack, arquitetura (bordas, depois capabilities) e,
por fim, as regras de import como erro no CI. Cada fase tem os seus pull
requests, sem misturar mudança de estrutura com mudança de comportamento.

## Decision

Instalar o template `monorepo` do harness sem substituir nenhum arquivo do
projeto e seguir as fases do harness, um pull request por passo, com a
auditoria `project-audit` como portão entre as fases.

- `docs/foundations/`, `docs/stack/` e `docs/README.md` são projeções do
  plugin tc96, em inglês e iguais à origem byte a byte. São a exceção à regra
  de `docs/` em pt-BR do `AGENTS.md`; uma mudança local entra em
  `local-changes`, com uma decisão.
- O índice do projeto e o status das ADRs passam de `docs/README.md` para
  `docs/index.md`, seções "Documentos do projeto" e "Status das ADRs".
- As decisões novas entram em `docs/decisions/` e continuam a numeração das
  ADRs de `docs/architecture/decisions/` (esta é a 0016).
- O `AGENTS.md` ganha Boundaries (as regras de "sempre" e "nunca" que já
  estavam em Rules), Which source wins e References (a antiga seção Docs),
  dentro do teto de 600 palavras do `@tc96/agent-docs`.

## Options considered

| Option | For | Against |
|---|---|---|
| Instalar com `--force` | um só comando | apaga o `AGENTS.md` e o índice do projeto |
| Instalar sem `--force` e mesclar à mão (escolhida) | nada do projeto se perde | o `AGENTS.md` e o índice precisam de mesclagem manual |
| Mover as ADRs para `docs/decisions/` neste PR | um só lugar para decisões | muitos links mudam num PR que deveria ser só de instalação |

## Consequences

- Auditoria depois deste PR: L2 (docs instalados e atuais). Próximo passo:
  `tool.linter`.
- Os mapas do template chegam em rascunho (`Status: draft`) e com
  placeholders; cada fase seguinte os preenche.
- Os documentos antigos e os mapas do template cobrem os mesmos assuntos até
  a fase que os junta:

| Documento atual | Mapa do template | Fase |
|---|---|---|
| `docs/guidelines/testing.md` | `docs/TESTING.md` | tooling |
| `docs/guidelines/ci.md` | `docs/OPERATIONS.md`, `ARCHITECTURE.md` (Enforcement) | tooling |
| `docs/guidelines/packages.md` | `docs/REQUIREMENTS.md`, `docs/STRUCTURE.md` | stack |
| `docs/guidelines/env.md` | `docs/OPERATIONS.md` | stack |
| `docs/architecture/overview.md` | `ARCHITECTURE.md`, `docs/STRUCTURE.md`, `docs/capabilities/` | arquitetura |
| `docs/architecture/decisions/` | `docs/decisions/` | arquitetura |

## Follow-up

| Change | Where | Tracked in |
|---|---|---|
| Decidir `tool.linter`: manter `oxlint && knip` ou passar a `bun lint` (o mesmo `.oxlintrc.json`); a decisão leva a linha `Audit: tool.linter` | `docs/decisions/` | auditoria, `tool.linter` |
| Escrever as versões em uso: o projeto roda Bun 1.4.5 e TypeScript 7.0.2, e o template traz Bun 1.5.0 e TypeScript 7.1.2 | `docs/REQUIREMENTS.md` | auditoria, `stack.requirements` |
| Revisões de stack: `react-review`, `tanstack-review`, `zod`, `drizzle-query`, `drizzle-schema`, `elysia` | um PR por revisão | auditoria, `stack.review` |
| Escrever os workspaces e catalogar `activity`, `jobs`, `tasks`, `users` (`bin/new-project.sh --capability=…`) | `docs/STRUCTURE.md`, `docs/capabilities/` | auditoria, `arch.structure`, `arch.catalog` |
| `mono-review` no repositório inteiro | — | auditoria, `arch.review` |
| As regras de `.oxlintrc.json` na tabela Enforcement, com um caso plantado | `ARCHITECTURE.md` | auditoria, `enforce.table`, `enforce.planted` |
| Os nomes de skill do `AGENTS.md` (`/tc96:arch-monorepo`, `/tc96:arch-app`, `/tc96:react-structure`) não existem no plugin 0.18.0; os atuais são `mono-review`, `mono-write` e `react` | `AGENTS.md` | este registro |
| A tabela de ADRs não tem a linha da 0014 (falta anterior a este PR) | `docs/index.md` | `docs/waves/foundation/W7-delivery.md` |
