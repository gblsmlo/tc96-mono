# 0001. Os pacotes do tc96-core são dependências npm versionadas, não fonte copiada por CLI

- **Status:** Superseded by ADR-0007 (dono, na conversa de 2026-11-14)
- **Date:** 2026-11-07
- **Origin:** `.specs/ROADMAP.md` e `.specs/features/CORE-01-auth/spec.md`
- **Supersedes:** none

## Context

Três repositórios têm cópias do mesmo `packages/core/auth`: o tc96-mono (`tc96-mono/packages/core/auth/src/auth.ts:25-33`) e o lemind-mono (`lemind-mono/packages/core/auth/src/auth.ts:31-39`). As cópias já divergiram (`cookieDomain`, hooks de organização), e nenhum caminho leva uma melhoria de volta ao template nem a um projeto novo.

O tc96-parttens distribui a UI copiando fonte por CLI (`tc96-parttens/docs/architecture/installation-contract.md`). O lemind trata esses arquivos como somente leitura e usa `parttens:check` para pegar drift (`lemind-mono/AGENTS.md:50`). O escopo `@tc96/*` é o escopo dos workspaces locais do template (`tc96-mono/AGENTS.md:3`), e cada consumidor tem o seu (`@lemind/*`). O consumidor exige uma cópia só de `drizzle-orm` (`tc96-mono/bunfig.toml:4`).

## Decision

Vamos publicar cada domínio do tc96-core como pacotes `@tc96/core-<domínio>` no npm (um domínio com várias responsabilidades vira uma família `@tc96/core-<domínio>-<responsabilidade>` em lockstep, ADR-0003), com semver e CHANGELOG, consumidos como dependência (`bun add @tc96/core-auth-config`). O pacote não conhece o nome do pacote de banco do consumidor: recebe `db` e `schema` como argumentos. `better-auth` e `drizzle-orm` são `peerDependencies`. O artefato é `dist/` (ESM + `.d.ts`), publicado com provenance por uma GitHub release com tag `core-<domínio>-vX.Y.Z`. Uma mudança específica de um consumidor vira opção do pacote ou extensão no consumidor (ou `bun patch` temporário); uma mudança genérica vira PR no tc96-core e uma release. A UI continua sendo fonte copiada (tc96-parttens → tc96-ui): o consumidor é dono do tema e dos componentes.

**Axis that decided it:** distribution

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| (a) Registry com CLI que copia o fonte, como o tc96-parttens | Código de segurança e de persistência pede versão única e upgrade por semver. As cópias já divergiram, e um CLI novo tem custo. O consumidor já não edita o fonte instalado, então a dependência dá o mesmo com menos máquina. |
| (b) Git submodule ou subtree | Não dá versão nem changelog, e o Bun não resolve um subcaminho de monorepo como dependência git. |
| (c) Status quo: copiar à mão entre repositórios | É a causa do problema. |
| (d) Um único pacote `@tc96/core` com subpaths | Adiado, não descartado: fica como lacuna para o dono, porque um pacote por domínio segue o desenho `packages/core/<domínio>` dos consumidores. [GAP: um pacote por domínio ou `@tc96/core` com subpaths? — decide: dono] |

## Consequences

- **Gains:** uma versão por consumidor, sem drift; changelog e semver; provenance; nenhum escopo colide (`@tc96/core-auth` não colide com `@tc96/auth` local).
- **Costs:** etapa de build e pipeline de release no tc96-core. O consumidor não edita o pacote, então precisa de opções ou de PR upstream. Os peers (`drizzle-orm`, `better-auth`) têm de se alinhar entre core e consumidor. Um projeto novo que renomeia `@tc96/*` para `@acme/*` precisa preservar `@tc96/core-*` (proposed: o script de escopo da fase 5 ignora `@tc96/core-*`). Até o lemind adotar, o pacote fica em 0.x.
- **Verifiable invariants:**
  1. Nenhum consumidor tem `packages/core/auth`. Passo `no-copy` do consumer check; tipo: integração; roda com `bun run test:consumer:mono`.
  2. O consumidor tem uma só versão de `drizzle-orm` e de `better-auth` no lockfile. Tipo: estático; roda com `bun pm ls` no consumer check.
  3. O tarball publicado contém só `dist/`, `package.json`, `README.md` e `CHANGELOG.md`. Tipo: unit; `test/pack.test.ts`, com `bun pm pack --dry-run`.
  4. A tag da release é igual à versão do `package.json`. Tipo: CI (passo de conferência em `publish.yml`, antes do `npm publish`); não há nível mais barato, porque a tag só existe na release.

## Open questions

- [GAP: um pacote por domínio (`@tc96/core-auth`) ou `@tc96/core` com subpaths? — decide: dono]
