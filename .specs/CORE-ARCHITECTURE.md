---
title: Arquitetura de monorepo do tc96-core (core, sdks, clients, runners e kits)
status: Draft (lacunas fechadas pelo dono em 2026-11-14; ondas 0 a 5 construídas no branch `feat/core-architecture`; vira Accepted com as ADRs da onda 0)
date: 2026-11-14
owner: dono do tc96 (aprova); planejador: Claude, sob delegação de 2026-11-14
---

> **Histórico:** este documento descreve o modelo SSOT do tc96-core (pacotes publicados no npm) e foi substituído por `.specs/TEMPLATE.md` e pela ADR-0007 (`.specs/adr/0007-tc96-mono-as-kickoff-template.md`); os caminhos citados aqui são do tc96-core.

# Arquitetura de monorepo do tc96-core

Este documento separa o que é SDK e o que é tooling dentro de `packages/auth`, define core, sdk, client, runner e kit para todo o tc96-core, e ordena em ondas o trabalho que leva o repositório até essa forma. É o mapa que o time de agents segue ao criar ou mover código no tc96-core.

Rótulos (os mesmos do `ROADMAP.md`): **Fato** é o que foi lido no código em 2026-11-14 no branch `feat/core-umbrella` (03d1eaf), com `caminho:linha` relativo à raiz do tc96-core. **Proposta** é uma decisão do planejador. **Decidido** é o que o dono fechou em 2026-11-14 (seção 6).

## 1. Referências de arquitetura de monorepo

A proposta combina três modelos conhecidos e não inventa um quarto:

| Referência | O que tomamos dela |
| --- | --- |
| Nx: tipos de biblioteca e tags (`scope:*` × `type:*`) checadas por `@nx/enforce-module-boundaries` | Duas dimensões independentes por pacote, **família** (domínio) e **kind** (papel), e uma matriz de quem pode importar quem, checada por máquina e não por revisão |
| Turborepo e create-t3-turbo: `apps/` + `packages/` + `tooling/` | O tooling é workspace próprio, privado e nunca publicado, separado do que vai para o npm. Na fábrica o lugar é `packages/tooling/*`, como no lemind-mono (`lemind-mono/ARQUITETURA.md:72`) |
| Better Auth (`better-auth` no servidor, `better-auth/client` e `better-auth/react` no cliente) e FSD v2.1 (já adotado pela ADR-0003) | O corte servidor/cliente de um domínio, e a direção só para baixo dentro de uma família (`FSD-IMP-01`) |

## 2. Diagnóstico (Fato)

| # | Achado | Onde |
| --- | --- | --- |
| F1 | `actions` mistura duas plataformas: ações do navegador (`signInWithEmail`, `redirectTo` com `window.location`, `signOutThroughProxy` com `fetch` relativo) e handlers de servidor de BFF (`proxyAuthRequest`, `fetchSessionUser`). Nenhum consumidor usa os handlers ainda: a web do tc96-mono importa só `redirectTo` | `packages/auth/actions/src/index.ts:1-5`, `packages/auth/actions/src/redirect-to.ts:3`, `tc96-mono/apps/web/src/features/auth/pages/sign-in-page.tsx:1` |
| F2 | O tooling de teste e de empacotamento vive copiado dentro de cada pacote publicado: `pack.test.ts` (141 a 156 linhas, ×7), `entries.test.ts` (×7, contando o da fachada), `test/db.ts` (×3, idênticos), `test/dom.ts` e `test/testing-library.ts` (×2, idênticos), `test/drizzle/0000_fixture.sql` (×3, idênticos), `test/schema.ts` (×2, idênticos). São cerca de 2.100 linhas, e a maior parte é a mesma lógica com outra spec | `packages/auth/*/test/`, `packages/core/test/pack.test.ts` |
| F3 | O tooling de release e de fronteiras conhece só auth: a lista `AUTH_PACKAGES`, o prefixo `core-auth-v`, o caso especial do guarda-chuva em `authPackageDir`, e o mapa `AUTH_FAMILY_BOUNDARIES` escrito à mão e repetido em `bunfig.toml [lint]` (duas fontes para a mesma regra). A fase 3 traz quatro famílias novas (`database`, `env`, `http`, `observability`) | `scripts/auth-family.ts:8,23,38,43`, `bunfig.toml:24` |
| F4 | `scripts/` não é workspace: tem `tsconfig.json` mas não tem `package.json`, então suas dependências são implícitas (a raiz não declara nenhuma). O consumer check da CORE-02 (git, tarballs, relatório) ainda não tem onde morar | `scripts/`, `package.json` |
| F5 | `@tc96/core` é a fachada do lado servidor, mas o nome sugere o kernel do domínio. O `AGENTS.md` e o `bunfig.toml` citam a ADR-0005, e o arquivo não existe: `.specs/adr/` vai até a 0004 | `AGENTS.md:3,6`, `packages/core/src/index.ts`, `.specs/adr/` |
| F6 | Todos os pacotes compilam com `--target node`, inclusive `actions`, `hooks` e `forms`, que rodam no navegador | `packages/auth/{actions,hooks,forms}/package.json:27` |
| F7 | Nada foi publicado ainda: a T22 (`core-auth-v0.1.0`) espera o dono, e o tc96-mono consome tarballs vendorizados em branches. Reestruturar agora não quebra nenhum consumidor | `.specs/features/CORE-01-auth/tasks.md`, `tc96-mono/vendor/tc96-core/` |

O que já está certo e fica: um pacote por responsabilidade com peers próprios (ADR-0003), barrels com `export *` e teste de bundle, `exports` fechados, `linker = "hoisted"`, regras de fronteira como testes (ADR-0004), release em lockstep por família.

## 3. Taxonomia (Proposta)

Todo workspace do tc96-core tem uma **família** (o domínio: `auth`, e na fase 3 `database`, `env`, `http`, `observability`) e um **kind** (o papel). O kind responde a uma pergunta só: *onde esse código roda em relação à api do consumidor?*

| Kind | Definição | Roda em | Publicado | Pacotes de hoje |
| --- | --- | --- | --- | --- |
| **core** | O contrato do domínio, sem I/O: tabelas (fábricas de schema), validadores, tipos de erro. Os dois lados da api o importam | servidor, navegador e tooling (isomórfico) | sim | `@tc96/core-auth-schemas` (`./tables`, `./validators`) |
| **sdk** | O que a api do consumidor embute no próprio processo para servir o domínio: composição do Better Auth sobre o `db`, plugin Elysia, fachada | processo da api (`apps/api`) | sim | `@tc96/core-auth-config`, `@tc96/core-auth-api`, `@tc96/core-server` (fachada) |
| **client** | O que fala com a api por HTTP, de fora do processo dela: ações sobre o cliente Better Auth, hooks React, formulários, e os handlers de BFF que o servidor de um app (SSR) usa para repassar `/api/auth/*` | navegador, ou servidor do app web/admin | sim | `@tc96/core-auth-actions` (`.` navegador, `./server` BFF), `@tc96/core-auth-hooks`, `@tc96/core-auth-forms` |
| **runner** | Um processo com entrypoint próprio (`import.meta.main` ou `bin`) que age sobre o repositório: release, fronteiras, consumer check, scaffolding | CI e máquina do dev | nunca | `@tc96/boundaries`, `@tc96/release`, `@tc96/consumer-check` (vazio, casa da CORE-02) |
| **kit** | Biblioteca ou config que só ajuda a configurar, testar ou empacotar | testes e build | nunca | `@tc96/config`, `@tc96/test-kit`, `@tc96/package-checks`, `@tc96/core-auth-testing` |

"SDK" e "tooling" ficam assim: **sdk + client + core** são o que o consumidor instala do npm; **runner + kit** são o tooling, que nunca sai do repositório.

A plataforma é a segunda propriedade, declarada por **entrada** do `exports`, porque um pacote client pode ter uma entrada de navegador e outra de servidor:

| Plataforma | Pode usar | Não pode usar | Alvo do `bun build` |
| --- | --- | --- | --- |
| `isomorphic` | só dependências declaradas | `node:*`, `bun`, `Bun.*`, `window`, `document`, `react`, `react-dom` (revisão da onda 1) | `browser` |
| `browser` | DOM, React | `node:*`, `bun`, `Bun.*` | `browser` |
| `server` | `node:*`, `fetch`, `Request`/`Response` | `window`, `document`, React | `node` |

### 3.1 Matriz de dependências (o que um `src/**` pode importar)

| de ↓ / para → | core | sdk | client | kit | runner |
| --- | --- | --- | --- | --- | --- |
| **core** | ✔ abaixo na família | ✘ | ✘ | ✘ | ✘ |
| **sdk** | ✔ | ✔ abaixo na família (a fachada: só sdk, sem código próprio) | ✘ | ✘ | ✘ |
| **client** | ✔ | ✘ | ✔ abaixo na família | ✘ | ✘ |
| **kit** | ✔ | ✘ | ✘ | ✔ | ✘ |
| **runner** | ✔ | ✔ | ✔ | ✔ | ✘ |

Mais seis regras:

1. `test/**` de um pacote publicado pode importar um kit, declarado em `devDependencies`. Nenhum kit nem runner aparece em `dependencies` ou `peerDependencies` de um pacote publicado (o pack test prova).
2. Ninguém importa um runner.
3. As arestas são as `dependencies` e `peerDependencies` declaradas no `package.json`: um import de `src/**` que não está declarado falha (um `import type` pode vir de uma `devDependency`), e o grafo de declarações é acíclico. A direção `forms → hooks → actions → schemas` e `api → config → schemas` sai disso, e quem revisa vê uma aresta nova no diff do `package.json`.
4. sdk e client nunca se importam. O contrato que os dois compartilham desce para o core da família.
5. Nenhum `src/**` importa pacote de outra família, em nenhum kind (Decidido). A ligação entre famílias acontece no consumidor, por injeção, como a ADR-0002 já faz: `authSchema({ users })` recebe a tabela de usuários e `createAuth(db, …)` recebe o `db`. Abrir uma aresta entre famílias pede uma ADR nova que mude esta matriz. É o default de `depConstraints` do Nx (scope só importa o próprio scope).
6. Ninguém importa uma fachada (`tc96.facade`): ela fica no topo do grafo (ADR-0005).
7. Todo workspace declara `tc96.family` explicitamente: `null` no tooling genérico e na fachada, o nome da família num kit da família (`packages/auth/testing`).

### 3.2 Manifesto por pacote

Cada `package.json` declara família, kind e plataforma por entrada. Esse campo é a única fonte do runner de fronteiras, do runner de release e dos pack tests:

```jsonc
// packages/auth/actions/package.json
"tc96": {
  "family": "auth",
  "kind": "client",
  "platform": { ".": "browser", "./server": "server" }
}
```

```jsonc
// packages/core-server/package.json: a fachada é sdk, sem família própria, e diz o que re-exporta
"tc96": { "family": null, "kind": "sdk", "facade": ["auth"], "platform": { ".": "server" } }
```

Com o manifesto, `AUTH_PACKAGES` e `AUTH_FAMILY_BOUNDARIES` deixam de ser escritos à mão (F3). Os membros de uma família são os workspaces públicos com aquele `family`, a ordem de publicação é a ordem topológica das `dependencies`, e o `bunfig.toml [lint]` é gerado pelo runner de fronteiras, não copiado.

### 3.3 Layout alvo

```
packages/
  auth/                                   família auth (release em lockstep, tag core-auth-vX.Y.Z)
    schemas/   @tc96/core-auth-schemas    core    ./tables, ./validators (isomorphic)
    config/    @tc96/core-auth-config     sdk     . (server)
    api/       @tc96/core-auth-api        sdk     . (server)
    actions/   @tc96/core-auth-actions    client  . (browser), ./server (server: proxyAuthRequest, fetchSessionUser, loginUrl)
    hooks/     @tc96/core-auth-hooks      client  . (browser)
    forms/     @tc96/core-auth-forms      client  . (browser)
    testing/   @tc96/core-auth-testing    kit     ./schema, ./migrations, ./db (createFixtureDb); fonte em src/ e drizzle/ (privado)
  core-server/ @tc96/core-server          sdk     fachada do lado servidor da família auth (ADR-0005)
  config/      @tc96/config               kit     tsconfig estático (privado; como em todo repo da fábrica)
  tooling/                                tudo privado, nunca publicado
    test-kit/        @tc96/test-kit        kit     createPgliteDb, registro do happy-dom, setup do Testing Library
    package-checks/  @tc96/package-checks  kit     checkPackedTarball(spec) e checkEntries(spec), lidos do manifesto
    boundaries/      @tc96/boundaries      runner  matriz da seção 3.1 sobre o manifesto; gera bunfig.toml [lint]
    release/         @tc96/release         runner  release.ts por família (ex-scripts/), registro derivado do manifesto
    consumer-check/  @tc96/consumer-check  runner  CORE-02
  (fase 3) database/, env/, http/, observability/: famílias de core e sdk, sem client
```

`scripts/` deixa de existir. As duas mudanças de API pública são a entrada `./server` de `actions` e o nome `@tc96/core-server` da fachada (Decidido). As duas saem antes da primeira publicação, então nenhum consumidor quebra.

### 3.3.1 O que o runner de fronteiras checa além da matriz (construído na CORE-04)

- Todo `packages/**/package.json` é um workspace listado na raiz.
- Nenhum par de arquivos em `test/` tem o mesmo conteúdo.
- Nenhum pacote publicado sem entrada `browser` tem `[test] preload` de DOM, e a raiz não tem `[test] preload`.
- A raiz não tem `scripts/` nem Vite+.
- Um pacote publicado declara `exports`.
- `tc96.forbidden` vale só para `src/**`; em `test/**` valem só as regras de kit, runner e fachada.

O runner de release (`@tc96/release`) aceita `<família> [--dry-run]`, `--list <família>`, `--verify-tag <tag>` e `--parse-tag <tag>`, e o `publish.yml` publica qualquer tag `core-*-v*` de uma família conhecida.

### 3.4 A fábrica inteira pela mesma lente

| Kind | No tc96-core | No consumidor (tc96-mono, lemind-mono) |
| --- | --- | --- |
| core | `@tc96/core-auth-schemas` | `packages/infra/database` adota `authSchema({ users })`; `packages/core/<domínio>` com os contratos do produto |
| sdk | `config`, `api`, `@tc96/core-server` | embutidos em `apps/api` |
| client | `actions`, `hooks`, `forms` | usados por `apps/web` e `apps/admin`; `actions/server` na rota de proxy do SSR |
| runner | `packages/tooling/{release,boundaries,consumer-check}` | `apps/*` (os processos implantados) e `packages/tooling/*` (seed, evals, dev-proxy) |
| kit | `packages/config`, `packages/tooling/{test-kit,package-checks}` | `packages/config` |

Atenção ao termo: no lemind, "runners" também nomeia `asUser` e `inWorkspace`, que abrem uma transação com o tenant (`lemind-mono/SECURITY.md:72`). Nesta taxonomia essas funções são **sdk** (na fase 3, `withOrganization` de `@tc96/core-database`), e "runner" quer dizer só um processo com entrypoint.

### 3.5 Onde vai um código novo (árvore para os agents)

1. É página, layout, shell ou componente visual? → não é tc96-core: vai para o tc96-ui ou para o consumidor.
2. Roda como processo próprio no CI ou na máquina do dev, e nunca no app do consumidor? → **runner** em `packages/tooling/<nome>`.
3. Só configura, testa ou empacota, e nunca é publicado? → **kit**: em `packages/config` se for estático, em `packages/tooling/<nome>` se for genérico, em `packages/<família>/testing` se for da família.
4. É contrato do domínio sem I/O (tabela, validador, tipo de erro) e os dois lados da api o usam? → **core** da família, numa entrada por segmento.
5. Roda dentro do processo da api do consumidor (Better Auth, Elysia, `db`)? → **sdk** da família, e entra na fachada `@tc96/core-server` só se for da família auth (seção 6, item 4).
6. Fala com a api por HTTP? → **client** da família. No navegador vai na entrada `.`, no servidor de um app na entrada `./server`. React fica em `hooks` (estado) ou `forms` (UI injetada).
7. Só um pacote usa? → fica nele. Sobe para core ou para um kit quando um segundo consumidor aparece (`FSD-PLACE-01`, e a regra do tc96-mono para tooling compartilhado, `tc96-mono/AGENTS.md:22`).

## 4. Plano em ondas para o time de agents (Proposta)

Cada onda vira um PR empilhado sobre o anterior (git-ship), passa por `bun run check` verde e por revisão antes da seguinte. As ondas 1 a 4 entram **antes** da primeira publicação `core-auth-v0.1.0` (F7). O dono decidiu segurar a T22 até a onda 4 terminar.

| Onda | Objetivo | Entregas | Pronto quando | Agents |
| --- | --- | --- | --- | --- |
| 0 · Decisão | O dono aceita a taxonomia, e ela vira ADR e feature | ADR-0005 (fachada `@tc96/core-server`, só da família auth, em lockstep com ela; hoje citada e ausente), ADR-0006 (taxonomia: kinds, plataformas, manifesto `tc96`, matriz com a regra 5, `packages/tooling`, `[lint]` gerado), `features/CORE-04-architecture/{spec,tasks}.md`; `ROADMAP.md` ganha a CORE-04 na fase 1, registra que a T22 espera a onda 4 e fecha suas lacunas de nome | dono marca as ADRs como Accepted | conversa principal decide; `doc-writer` (doc-adr ×2, doc-tasks) e `doc-writer-deep` (doc-spec) escrevem |
| 1 · Manifesto e fronteiras | As fronteiras saem do manifesto, não de listas à mão | campo `tc96` em todo `package.json`; `packages/tooling/boundaries` (move `scripts/boundaries.test.ts`) checa a matriz 3.1, imports ⊆ dependências declaradas, grafo acíclico e plataforma por entrada; gera `bunfig.toml [lint]`; `AUTH_FAMILY_BOUNDARIES` removido | um import client → sdk, um import não declarado e um `node:*` numa entrada `browser` fazem o teste falhar (provado por fixture); check verde | `backend-build`; `backend-review` |
| 2 · Kits | O tooling sai de dentro dos pacotes publicados (F2) | `packages/tooling/test-kit`, `packages/tooling/package-checks`, `packages/auth/testing`; os 7 pack tests e os 6 entries tests viram specs curtas lidas do manifesto; `db.ts`, `dom.ts`, `testing-library.ts` e as fixtures somem dos pacotes | nenhum arquivo de tooling repetido entre pacotes; o pack test prova que nenhum kit está em `dependencies`; contagem de testes igual ou maior que antes | `backend-build`; `bun-test-review` sobre a suíte migrada; `backend-review` |
| 3 · Runners | Release e consumer check viram workspaces genéricos por família (F3, F4) | `packages/tooling/release` (move `release.ts` e `release.test.ts`; `auth-family.ts` vira registro derivado do manifesto; tag `core-<família>-vX.Y.Z`); `publish.yml` e `release-check.yml` leem o runner; `packages/tooling/consumer-check` criado vazio como casa da CORE-02; `scripts/` removido; scripts da raiz (`test:tooling` no lugar de `test:scripts`) | `bun packages/tooling/release --list auth` imprime a mesma ordem de hoje; `--verify-tag core-auth-v0.1.0` passa; um pacote de família fictícia entra no registro sem editar o runner (teste) | `backend-build`; `backend-review` |
| 4 · Corte servidor/cliente e nomes públicos | Cada entrada roda em uma plataforma só (F1, F6) e a fachada tem o nome do seu kind (F5) | `packages/core` → `packages/core-server` e `@tc96/core` → `@tc96/core-server` (imports do worktree `core-umbrella-adoption` do tc96-mono incluídos); entrada `./server` em `actions` com `proxyAuthRequest`, `fetchSessionUser` e `loginUrl`; a entrada `.` fica com o que roda no navegador; `actions` `.`, `hooks` e `forms` compilam com `--target browser`, e `./server`, `config`, `api` e `@tc96/core-server` com `--target node`; README de `actions` atualizado (a spec da CORE-03 muda na onda 5) | entries test fixa as duas listas de exports; probe de plataforma verde; tc96-mono (branch `feat/core-auth-web`) passa com os tarballs novos | `backend-build`; `backend-review`; `monorepo-audit` no tc96-mono |
| 5 · Guia para agents | A taxonomia está onde os agents leem | `AGENTS.md` com a seção "Kinds e onde vai um código novo" (3.5) e o layout novo; `README.md` com o layout; spec da CORE-03 com as duas entradas de `actions`; `.specs/ROADMAP.md` fase 3 com o kind de cada pacote novo (`database`: core `./tables` + sdk `createDb`/`withOrganization`; `env`: core shapes + sdk `createEnv`; `http`: sdk; `observability`: sdk) | um agent novo, só com o `AGENTS.md`, coloca um código de exemplo de cada kind no lugar certo (teste de mesa na revisão) | `doc-writer`; revisão do dono |
| 6 · Auditoria | A forma nova se sustenta | rodada do `monorepo-audit` no tc96-core comparada com este diagnóstico; achados viram tarefas da CORE-04 | nenhum achado alto aberto; F1 a F7 resolvidos ou com dono | `monorepo-audit`; `git-ship` abre e mantém a pilha de PRs |

Dependências entre ondas: 1 → 2 (os kits leem o manifesto) → 3 (o release lê o mesmo registro) → 4 (o corte usa o probe de plataforma da onda 1 e os checks da onda 2) → 5 → 6. A onda 0 vem antes de tudo.

### 4.1 Invariantes que a CORE-04 deve provar

1. Todo workspace tem `tc96.kind`, e o publicado tem também `tc96.family` (ou `facade`). Tipo: unit (runner de fronteiras).
2. Nenhum `src/**` viola a matriz 3.1, e todo import de pacote está declarado. Tipo: static (runner de fronteiras).
3. Nenhuma entrada usa API proibida para a sua plataforma. Tipo: static (`checkEntries`).
4. Nenhum pacote publicado tem kit ou runner em `dependencies` ou `peerDependencies`, e todo pacote `private` está fora do registro de release. Tipo: unit (pack test e runner de release).
5. `bunfig.toml [lint]` é igual ao que o runner gera. Tipo: unit.
6. A ordem de publicação de `auth` é a mesma de hoje (`schemas, config, api, actions, hooks, forms`, depois `@tc96/core-server`). Tipo: unit (runner de release).
7. Nenhum `src/**` importa pacote de outra família, e a fachada re-exporta só pacotes sdk das famílias listadas em `facade`. Tipo: static (runner de fronteiras).

## 5. Alternativas descartadas

| Alternativa | Por que perdeu |
| --- | --- |
| Pastas por kind (`packages/core/*`, `packages/sdk/*`, `packages/clients/*`) | A unidade de release é a família (lockstep, tag `core-auth-v`), e uma família ficaria espalhada por três pastas. O kind vai no manifesto e a família no caminho |
| Pacote novo `@tc96/core-auth-bff` para os handlers | Nenhum consumidor usa os handlers ainda (F1), e eles não têm peers próprios, que era o motivo de pacote separado na ADR-0003. Uma entrada `./server` deixa a plataforma explícita sem um sétimo membro, e vira pacote quando o admin do lemind os adotar, se precisar de peers |
| `tooling/` na raiz, como no create-t3-turbo | O tc96-mono e o lemind-mono usam `packages/tooling/*`, e a fábrica fica com uma convenção só |
| Manter o mapa de fronteiras à mão e só copiá-lo para a fase 3 | Já são duas fontes (`auth-family.ts` e `bunfig.toml [lint]`), e com cinco famílias seriam dez |
| "sdk" para tudo o que é publicado, com subtipos sdk-server e sdk-client | Esconde o corte que importa (dentro ou fora do processo da api) num sufixo. O dono aceitou os cinco kinds em 2026-11-14 |
| Fachada única para todas as famílias (`@tc96/core-server` re-exportando `database`, `env`, `http`) | Tiraria a fachada do lockstep de uma família e pediria uma tag e uma matriz de compatibilidade próprias. O padrão conservador do mercado é importar cada pacote de escopo direto (`@aws-sdk/client-*`, `@tanstack/*`), e a fachada só cresce com ADR quando houver demanda |
| Core de uma família importando core de outra | Acopla os ciclos de release das famílias. A injeção no consumidor (ADR-0002) já resolve os casos conhecidos |

## 6. Decisões do dono (2026-11-14)

1. **Kinds aceitos:** core, sdk, client, runner e kit, com as definições da seção 3.
2. **Publicação segura:** a T22 (`core-auth-v0.1.0`) espera as ondas 1 a 4.
3. **Fachada renomeada:** `@tc96/core` passa a ser `@tc96/core-server` (`packages/core-server`), na onda 4, antes da primeira publicação.
4. **Escopo da fachada** (o dono delegou ao planejador a opção conservadora e padrão do mercado): `@tc96/core-server` re-exporta só o sdk da família auth e sai em lockstep com ela (tag `core-auth-vX.Y.Z`). As famílias da fase 3 são importadas direto (`@tc96/core-database`, `@tc96/core-env`, `@tc96/core-http`). Ampliar a fachada pede ADR, e ela passa a ter tag própria.
5. **`bunfig.toml [lint]` gerado** pelo runner de fronteiras a partir do manifesto.
6. **Sem import entre famílias** (o dono delegou ao planejador a opção conservadora e padrão do mercado): regra 5 da seção 3.1. A composição acontece no consumidor, por injeção (ADR-0002).
7. **Branch e PR:** fora de escopo por enquanto, porque o trabalho ainda está em planejamento.
