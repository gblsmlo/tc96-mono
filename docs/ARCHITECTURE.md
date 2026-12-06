# Arquitetura do tc96-mono

Este documento define a arquitetura do template, do macro ao micro: o monorepo e os seus workspaces, as capacidades que o cortam, a direção das dependências, onde mora cada código novo, um app por dentro e, por fim, uma feature por dentro. Ele explica o desenho e o porquê. As regras operacionais (comandos, versões, dependências, comentários, banco, auth, testes) ficam no [`AGENTS.md`](../AGENTS.md). As decisões, com o contexto e o custo de cada uma, ficam nas ADRs de [`.specs/adr/`](../.specs/adr/). Quando este documento e uma ADR aceita divergirem, vale a ADR, e este documento é o que precisa ser corrigido.

## Sumário

1. [Vocabulário](#1-vocabulário)
2. [A forma](#2-a-forma)
3. [O mapa do monorepo](#3-o-mapa-do-monorepo)
4. [Verticalidade: uma coluna por capacidade](#4-verticalidade-uma-coluna-por-capacidade)
5. [Kinds, plataformas e direção das dependências](#5-kinds-plataformas-e-direção-das-dependências)
6. [Onde mora o código novo](#6-onde-mora-o-código-novo)
7. [O domínio por dentro](#7-o-domínio-por-dentro)
8. [A infra por dentro](#8-a-infra-por-dentro)
9. [Os apps](#9-os-apps)
10. [A feature por dentro](#10-a-feature-por-dentro)
11. [Fronteiras](#11-fronteiras)
12. [O caminho de um pedido](#12-o-caminho-de-um-pedido)
13. [Uma funcionalidade de ponta a ponta](#13-uma-funcionalidade-de-ponta-a-ponta)
14. [Uma capacidade nova](#14-uma-capacidade-nova)
15. [Como a arquitetura é verificada](#15-como-a-arquitetura-é-verificada)
16. [Decisões](#16-decisões)
17. [Limites conhecidos](#17-limites-conhecidos)

---

## 1. Vocabulário

| Termo | O que é | No código |
| --- | --- | --- |
| **Capacidade** | Uma área permanente do que o produto faz: "quem são os usuários de uma organização", "as tarefas da organização", "autenticação". Nunca fecha. | Uma família: um pacote de domínio (`packages/core/<capacidade>`) ou uma família de pacotes (`packages/auth/*`), mais a parte de cada app que a serve, todos com a mesma chave. |
| **Funcionalidade** | Uma mudança entregável dentro de **uma** capacidade, com benefício e critério de pronto: "um membro conclui uma task". Fecha quando sai. | Nenhuma pasta de código própria. Ela acrescenta arquivos, exports, rotas e telas dentro da coluna da sua capacidade. O registro dela é a spec em `.specs/features/<ID>/` e o pull request. |
| **Vertical** (coluna) | Tudo o que serve uma capacidade, uma unidade por camada. | `packages/core/tasks`, `packages/infra/database/src/{schemas,stores}/tasks.ts`, `apps/api/src/features/tasks`, `apps/admin/src/features/tasks`. |
| **Porta** | Uma interface que o domínio declara para dizer do que precisa do mundo, nas palavras dele. | `packages/core/<capacidade>/src/gateway.ts` (`UsersGateway`, `TasksGateway`). |
| **Adaptador** (store) | A implementação de uma porta: o SQL, os locks, o isolamento por organização. | `packages/infra/database/src/stores/<capacidade>.ts` (`createUserStore`, `createTaskStore`). |
| **Raiz de composição** | O único lugar que conhece domínio e infra ao mesmo tempo e liga um ao outro. | `apps/api/src/index.ts` (abre env, banco e auth) e `apps/api/src/app.ts` (monta os stores e os entrega aos módulos). |
| **Kind** | O tipo de um workspace, declarado no campo `tc96` do `package.json`: diz onde o código roda e quem pode importá-lo. | `app`, `domain`, `infra`, `contract`, `sdk`, `client`, `ui`, `runner`, `kit` (seção 5). |
| **Família** | O grupo de workspaces de uma capacidade, declarado no campo `tc96.family`. Duas famílias nunca se importam. | `users`, `tasks`, `auth`; `null` no que não tem capacidade (infra, ui, tooling, apps). |

A pasta `features/` de um app guarda **capacidades**, não funcionalidades: `apps/admin/src/features/tasks/` é o lado do admin da capacidade `tasks` e nunca fecha. Uma funcionalidade aparece no nome dos arquivos (`task-create-form.tsx`), dos casos de uso (`updateTask`), das rotas (`PATCH /tasks/:id`) e na spec, nunca como pasta.

---

## 2. A forma

O template é **ports and adapters** ([ADR-0011](../.specs/adr/0011-domain-ports-infra-adapters.md)). A dependência do código-fonte aponta para o domínio:

```
              apps/admin, apps/web ─ ─ ─ import type { App } ─ ─ ─►  apps/api
                      │                                                  │
                      │ contratos (zod)                                  │ raiz de composição
                      ▼                                                  ▼
   packages/core/<capacidade>  ◄──────────────────────────────  packages/infra/database
   domain: contrato, porta,          import type (devDependencies)   tabelas, stores, migrations
   regras, casos de uso; só zod                                      o store implementa a porta

   packages/auth/*   a família de auth: contract (isomórfico), sdk (no processo da api), client (fala por HTTP)
   packages/ui, utils, config, tooling   o que não conhece capacidade
```

- **O domínio não depende de nada técnico.** Ele declara as portas de que precisa e decide as regras. Não conhece tabela, SQL, transação, RLS, HTTP nem framework.
- **A infra implementa as portas.** Ela importa do domínio só os tipos, e por isso a dependência aponta para dentro. Trocar o banco ou o ORM muda um store, nunca uma regra.
- **Os apps ficam na ponta.** Ninguém importa um app, com uma exceção: o admin importa `type App` do api, que o Eden precisa e o build apaga.

O efeito prático: uma regra de negócio se testa sem banco, com uma porta em memória, e o SQL se testa com as regras reais por cima.

---

## 3. O mapa do monorepo

Cada pasta abaixo é um workspace com o seu `package.json`, o seu kind e a sua família:

```
apps/                         o que roda: os apps de deploy (kind app; entre apps, só `import type`) e a suíte de navegador (ADR-0012)
  api/                        @tc96/api         Elysia, :3001; a raiz de composição (env, banco, auth)
  admin/                      @tc96/admin       TanStack Start, :4000; fala com a api pelo Eden (`type App`)
  web/                        @tc96/web         Astro, :3000; o site público e as páginas de auth
  playwright/                 @tc96/playwright  runner: a suíte Playwright sobre os três apps (`bun run test:e2e`), fora do portão
packages/
  core/                       kind domain, uma família por pasta
    users/                    @tc96/users     domain (família users): contrato, gateway (portas), regras, casos de uso
    tasks/                    @tc96/tasks     domain (família tasks): as tasks da organização, uma tabela de tenant (TASKS-01)
    activity/                 @tc96/activity  o rastro só de acréscimo do que aconteceu com um registro, diffFields
    jobs/                     @tc96/jobs      a fila de jobs no Postgres: enfileirar, pegar, repetir, limpar
  infra/                      kind infra: técnico, sem regra de negócio
    database/                 @tc96/database       as tabelas (users, tasks, as seis de auth, activity_events, jobs), os stores que implementam as portas dos domínios, migrations, seeds, createDb, o banco de teste
    env/                      @tc96/env            createEnv e as formas de env
    observability/            @tc96/observability  logs, traces, auditoria
    helpers/                  @tc96/helpers        funções puras, importadas por arquivo (datas, dinheiro, CPF/CNPJ, cifra)
    vocabulary/               @tc96/vocabulary     os textos pt-BR de datas e prazos, importados por arquivo
    resend/                   @tc96/resend         o client do Resend sobre fetch
    storage/                  @tc96/storage        o client do Cloudflare R2 sobre Bun.S3Client
    ai/                       @tc96/ai             o gateway de modelos sobre o AI SDK; ./testing: createMockAi
  auth/                       a família de auth, como código-fonte
    schemas/                  @tc96/auth-schemas   contract  ./validators, ./env, ./access (isomórficos): os papéis e a matriz de permissões
    config/                   @tc96/auth-config    sdk       . (server): createAuth, authEnv, accessControl, accessRoles
    api/                      @tc96/auth-api       sdk       . (server): o authPlugin do Elysia (macros auth, permission)
    actions/                  @tc96/auth-actions   client    . (browser), ./server (server: proxyAuthRequest, fetchSessionUser, loginUrl, safeRedirect)
    hooks/                    @tc96/auth-hooks     client    . (browser): createAuthClient e os hooks React
  ui/                         @tc96/ui      ui (browser): os componentes COSS, como código-fonte
  utils/                      @tc96/utils   ui (isomórfico): cn e helpers pequenos
  config/                     @tc96/config  kit: o tsconfig compartilhado, só estático
  tooling/                    nunca importado por código de app
    affected-tests/           @tc96/affected-tests  runner: `test:affected`, os testes dos workspaces alterados e dos que dependem deles
    boundaries/               @tc96/boundaries      runner: as regras de dependência; gera o [lint] do bunfig.toml
    package-checks/           @tc96/package-checks  kit: o leitor do manifesto, as varreduras de import e de plataforma, checkEntries
    test-kit/                 @tc96/test-kit        kit: createPgliteDb, os preloads de happy-dom e Testing Library
    template/                 @tc96/template        runner: template:init e template:check
    env-leak-check/           @tc96/env-leak-check  runner: faz o build do admin e da web e falha com uma variável de servidor no bundle do cliente
    dev-proxy/                @tc96/dev-proxy       runner: o layout de hosts de produção em tc96.localhost para o dev local
    lint-rules/               @tc96/lint-rules      kit: o plugin oxlint das regras do próprio repositório
```

O `package.json` da raiz lista `apps/*`, `packages/auth/*`, `packages/config`, `packages/core/*`, `packages/infra/*`, `packages/tooling/*`, `packages/ui` e `packages/utils` em `workspaces`; todo `apps/*/package.json` e `packages/**/package.json` tem de ser um deles. Não existe pasta `scripts/`: o tooling do repositório é um workspace em `packages/tooling/*`.

---

## 4. Verticalidade: uma coluna por capacidade

Agrupar por papel técnico (`controllers/`, `services/`, `repositories/`) faz toda funcionalidade varrer todas as pastas, e a fronteira do negócio deixa de existir no código. Aqui o corte de topo é por capacidade, e as camadas vivem dentro de cada coluna:

| Camada | `users` | `tasks` | `auth` |
| --- | --- | --- | --- |
| Tela (admin, web) | `apps/admin/src/features/users/` | `apps/admin/src/features/tasks/`, `apps/web/src/features/tasks/` | `apps/admin/src/features/auth/`, `apps/web/src/features/auth/` |
| Entrada HTTP (api) | `apps/api/src/features/users/`, `features/me/` | `apps/api/src/features/tasks/` | `authPlugin` de `@tc96/auth-api`, em `/api/auth/*` |
| Domínio | `packages/core/users/` | `packages/core/tasks/` | `@tc96/auth-schemas` (contrato), `@tc96/auth-config` (sdk) |
| Persistência | `packages/infra/database/src/schemas/users.ts`, `src/stores/users.ts` | `src/schemas/tasks.ts`, `src/stores/tasks.ts` | `src/schemas/auth.ts` |

Uma **coluna** é uma capacidade; uma **linha** é uma camada. Uma funcionalidade é uma mudança confinada a uma coluna, que atravessa as linhas de que precisar. A coluna se sustenta pela **mesma chave** em todas as unidades (`tasks` no pacote, no módulo, na feature, na tabela, no store). Uma chave que difere entre camadas quebra a única coisa que amarra a coluna.

A coluna não é um pacote só, porque as camadas rodam em lugares diferentes: a regra roda sem banco, o store nunca vai ao navegador, a tela nunca toca o banco. Por isso a coluna é cortada em uma unidade por camada.

A família de auth tem outro formato (contract, sdk, client) porque ela atravessa a api e os clientes com código que roda dos dois lados; os domínios de produto começam como um pacote em `packages/core/<capacidade>`.

---

## 5. Kinds, plataformas e direção das dependências

O kind responde onde o código roda e quem pode importá-lo (`.specs/TEMPLATE.md`, seção 5). Todo workspace o declara no campo `tc96` do `package.json`, e o `@tc96/boundaries` prova as regras como testes.

| Kind | O que é | Exemplo |
| --- | --- | --- |
| `app` | Um processo de deploy: rotas, páginas, a raiz de composição. | `@tc96/api`, `@tc96/admin`, `@tc96/web` |
| `domain` | As regras de negócio de uma entidade que a api serve: o contrato, as portas de que precisa (`gateway.ts`), as regras puras e os casos de uso, com a porta como primeiro argumento. Não conhece tabela (ADR-0011). | `@tc96/users`, `@tc96/tasks` |
| `infra` | Blocos técnicos sem regra de negócio: o modelo de persistência e os stores que implementam as portas dos domínios, env, observabilidade. | `@tc96/database`, `@tc96/env` |
| `contract` | Formas isomórficas que os dois lados da api compartilham: validadores, formas de env, só sobre `zod`. | `@tc96/auth-schemas` |
| `sdk` | O código de uma família que roda dentro do processo da api. | `@tc96/auth-config`, `@tc96/auth-api` |
| `client` | O código de uma família que fala com a api por HTTP: entradas de navegador e entradas do servidor de um app. | `@tc96/auth-actions`, `@tc96/auth-hooks` |
| `ui` | Apresentação como código-fonte, importada só por apps. | `@tc96/ui`, `@tc96/utils` |
| `runner` | Um processo com entrada própria que age sobre o repositório; ninguém o importa. | `@tc96/boundaries`, `@tc96/template`, `@tc96/playwright` |
| `kit` | Configura ou testa; devDependency de quem não é tooling. | `@tc96/test-kit`, `@tc96/config` |

O campo `tc96` de todo `package.json` de workspace:

```jsonc
"tc96": {
  "family": "auth",                                     // obrigatório e explícito: null num workspace sem família
  "kind": "client",                                     // um dos nove kinds
  "platform": { ".": "browser", "./server": "server" }, // uma por entrada de exports, obrigatória em contract, sdk e client
  "forbidden": ["@tc96/ui"]                             // nomes npm que este workspace nunca importa, subcaminhos incluídos
}
```

A plataforma é declarada por entrada de `exports`, porque um client pode ter uma entrada de navegador e uma de servidor. O `@tc96/ui` não declara nenhuma: os `exports` dele são curingas (`./*`) que não nomeiam um arquivo só.

| Plataforma | Não pode usar |
| --- | --- |
| `isomorphic` | `node:*` e os built-ins do Node sem prefixo (`fs`), `bun`, `Bun.*`, `window`, `document`, React |
| `browser` | `node:*` e os built-ins do Node sem prefixo, `bun`, `Bun.*` |
| `server` | `window`, `document`, React |

O que cada kind pode importar, como o `@tc96/boundaries` cobra (uma lista fechada; "abaixo na família" vem do grafo sem ciclo):

| De ↓ | Pode importar |
| --- | --- |
| `app` | todo kind menos `app` e `runner`; outro app só com uma declaração inteira de `import type` (o admin pega `type App` do api) |
| `domain` | `contract` (ADR-0011: nunca `infra`, nem como tipo) |
| `infra` | `infra` abaixo dela; `domain` só com `import type`, declarado em `devDependencies` (um store implementa a porta de um domínio); nunca `contract`, `sdk`, `client`, `ui` |
| `contract` | nenhum workspace: só bibliotecas isomórficas |
| `sdk` | `contract` e `sdk` abaixo na família; `infra` só com `import type`, declarado em `devDependencies` (as tabelas chegam por injeção) |
| `client` | `contract` e `client` abaixo na família |
| `ui` | `ui` abaixo dela; só um `app` (ou um `runner`) importa uma `ui` (um client recebe a UI por injeção) |
| `runner` | todo kind menos `app` e `runner` |
| `kit` | `contract`, `kit` |

E, para todo workspace:

1. Todo import de pacote é declarado: um import de valor em `dependencies` ou `peerDependencies`; um `import type` pode usar `devDependencies` (B3). O grafo declarado entre workspaces não tem ciclo, em todo campo de dependência, `devDependencies` incluídas (B4).
2. `sdk` e `client` nunca se importam (B5); nenhum arquivo importa um pacote de outra família, entre duas famílias não nulas (B6). As famílias se compõem no app, por injeção (`createAuth(db, { schema })`).
3. Um kit é devDependency de quem não é tooling e só é importado de `test/**` (B7); ninguém importa nem depende de um runner (B8).
4. Todo arquivo que uma entrada alcança usa só o que a plataforma dela permite (B9); nada importa nem declara os nomes do seu `tc96.forbidden` (B11). Os apps proíbem com ele o que é de outro processo: a web e o admin proíbem `@tc96/auth-config`, `@tc96/auth-api` e `@tc96/database` (a web, também `@tc96/observability`), e a api proíbe `@tc96/auth-actions`, `@tc96/auth-hooks` e `@tc96/ui`.
5. Um import relativo nunca sai do seu workspace: o outro pacote se importa pelo nome. Dentro do `src/**` de um app, `src/components/**` nunca importa `src/features/**`, e uma feature de topo só é alcançada de fora pelo seu `index.ts` (B15); o `test/**` dela pode importar um módulo privado da feature.
6. O `test/**` responde às mesmas regras de import, lido sem os literais de string e de template (os testes citam imports proibidos como fixtures), com três permissões: um kit em `devDependencies`, um teste de sdk importando a infra que ele injeta (`createTestDb`) e um teste de infra importando o domínio que ela implementa (um store composto com os casos de uso reais).

A lista completa das regras, com o que cada uma recusa e as da raiz (catálogo, preloads, `[lint]`), está no [README do `@tc96/boundaries`](../packages/tooling/boundaries/README.md). As regras de dependência de terceiros (catálogo da raiz, peers) estão no `AGENTS.md`.

---

## 6. Onde mora o código novo

Do macro ao micro: primeiro o workspace, depois a pasta dentro dele. A primeira pergunta que casar decide.

1. **Uma rota, uma página, uma tela ou a fiação do processo?** O app (`apps/<app>`), na `features/<capacidade>/` dele, com o mesmo nome de pasta em todo app. Fica ali até aparecer um segundo consumidor. Como cada app se organiza por dentro está na seção 9, e a pasta de uma feature, na seção 10.
2. **Um componente visual ou um helper de estilo que os apps compartilham?** Uma `ui` (`@tc96/ui`; `@tc96/utils` para helpers isomórficos). Uma família nunca a importa: ela recebe os componentes por injeção.
3. **Um processo próprio, que roda no CI ou na máquina de quem desenvolve, nunca num app?** Um `runner` em `packages/tooling/<nome>`. A única exceção é a suíte de navegador, `apps/playwright`, que dirige os três apps de fora (ADR-0012).
4. **Só configura ou testa?** Um `kit`: `packages/config` se for estático, `packages/tooling/<nome>` se for genérico.
5. **Técnico, sem regra de negócio (um client, env, log), uma tabela, ou o SQL atrás da porta de um domínio?** `infra` em `packages/infra/<nome>`. Toda tabela mora em `@tc96/database` (`src/schemas`), o modelo de persistência, e todo store em `src/stores/` dele.
6. **As regras de uma entidade que a api serve?** Um `domain` em `packages/core/<entidade>` (ADR-0011), por dentro como a seção 7 descreve.
7. **Uma capacidade que atravessa a api e os clientes (como auth)?** Uma família em `packages/<família>/*`, por responsabilidade: as formas que os dois lados compartilham vão para o `contract`; o que roda dentro do processo da api, para um `sdk`; o que fala com a api por HTTP, para um `client` (entrada `.` no navegador, `./server` no servidor de um app; estado React em `hooks`).
8. **Usado por um pacote só?** Fica nele, e muda de lugar quando aparece um segundo consumidor.

Os detalhes de cada lugar:

- **Estender antes de criar.** Um pacote novo precisa de uma responsabilidade própria. Em auth, `config` compõe o Better Auth e o env dele (`createAuth`, `authEnv`), e `api` o adapta ao Elysia (plugin, macro, Problem Details); `hooks` guarda o estado React, e uma chamada ao client do Better Auth passa antes por uma action de `actions`, que recebe o client como argumento (`AuthClient`). O mesmo vale para o tooling: um modo novo de um runner que já existe, ou uma entrada nova de um kit que já existe, antes de um workspace novo.
- **As entradas do contrato de auth.** Em `@tc96/auth-schemas`, `./validators`, `./env` e `./access` importam só `zod`; um validador novo entra em `./validators`, num arquivo com nome de domínio. Um tipo novo de forma ganha uma entrada própria, com a sua plataforma.
- **Um domínio novo é uma família.** `packages/core/<nome>` tem a família com o nome da pasta (`@tc96/users` é a família `users`). Importa só o `contract` da própria família e bibliotecas isomórficas (`zod`); nunca importa infra (ADR-0011) nem o pacote de outra família (B6), então dois domínios se compõem no app, por injeção.
- **A porta de um domínio é implementada em `@tc96/database/stores`** (`createUserStore(db)`, `createTaskStore(db)`), que importa do domínio só os tipos (`import type`, `devDependencies`). Como o store é por dentro está na seção 8.
- **Os helpers de teste de uma infra** moram na entrada `./testing` dela, como o `createTestDb` de `@tc96/database/testing`; o `@tc96/test-kit` guarda só helpers genéricos que não conhecem workspace (PGlite, os preloads de DOM). Quem roda um helper sobre PGlite também declara `@electric-sql/pglite` nas `devDependencies`.
- **Um processo avulso que abre o banco** (um seed de demonstração, um backfill) é um `runner` em `packages/tooling/<nome>`: ele é a raiz de composição do próprio processo, então chama `createDb` com a URL do próprio `.env` (`packages/tooling/<nome>/.env`, a partir de um `.env.example` commitado), pode usar os contratos dos domínios e deixa os testes que precisam de banco fora do `test:tooling`, ou sobre PGlite. O seed de desenvolvimento continua sendo o `db:seed` de `@tc96/database`.
- **Comportamento novo numa família** começa por uma funcionalidade em `.specs/features/<ID>/` (`spec.md` e `tasks.md`).

O passo a passo de um pacote novo (manifesto, `bun install`, `lint:generate`, `entries.test.ts`) está no `AGENTS.md`.

---

## 7. O domínio por dentro

```
packages/core/<capacidade>/
├── package.json        tc96: { family: "<capacidade>", kind: "domain" }; exports ".", "./contract"; só zod
├── src/
│   ├── contract.ts     os schemas Zod de cada porta de entrada, escritos à mão, com o tipo inferido ao lado
│   ├── gateway.ts      as portas: o que o domínio precisa do armazenamento
│   ├── rules.ts        as regras puras, quando há regra além do contrato
│   ├── use-cases.ts    o que a capacidade faz, no formato (porta, input)
│   └── index.ts        export * de cada arquivo
└── test/               contrato, campos públicos, regras e casos de uso sobre uma porta em memória
```

- **O contrato é do domínio.** Ele decide o que cada chamador pode mandar e o que vê. O schema de resposta decide as colunas que saem: o store seleciona exatamente essas chaves, e uma coluna nova da tabela fica privada até alguém decidir. Por ser só Zod, o contrato é isomórfico e pode ir ao navegador (o admin valida a busca de uma rota com ele).
- **Casos de uso no formato `(porta, input)`.** A porta vem primeiro (`updateUser(users, input)`); a raiz de composição escolhe qual store a preenche.
- **A transação é do caso de uso, pela porta.** Um caso de uso que lê e escreve mais de uma vez abre `transaction(work)` na porta. As regras leem o que foi travado dentro dela, então a regra e a escrita veem o mesmo estado. Nenhum app abre transação.
- **Falha esperada é valor, não exceção.** `undefined` para o que não existe ou não pertence à organização; uma string para uma recusa do negócio (`'owner-only'`, `'last-owner'`). O app traduz cada uma num status HTTP.
- **O domínio não conhece o vocabulário de outra família.** Os papéis (`owner`, `member`) são de auth; um caso de uso de `users` recebe o papel como argumento, e o api passa o valor de `@tc96/auth-schemas/access`.
- **Só o que a porta precisa chega a ela.** Um caso de uso repassa os campos pelo nome (`name: patch.name`), nunca o objeto que veio de fora: um campo que o tipo não permite, posto em runtime, nunca alcança o store.
- **Os testes rodam sem banco**, sobre uma porta em memória que grava as chamadas (`test/memory-gateway.ts` de `@tc96/users`).

`@tc96/users` é o exemplo de identidade entre organizações, com regras de dono e transação com lock. `@tc96/tasks` é o exemplo de capacidade de uma organização (tabela de tenant), sem regras além do contrato.

---

## 8. A infra por dentro

`@tc96/database` é o modelo de persistência:

- **Tabelas** em `src/schemas/`, só com drizzle, sem Zod e sem driver. As tabelas do Better Auth moram aqui como tabelas drizzle comuns, e o `createAuth` as recebe por injeção.
- **Stores** em `src/stores/` (entrada `@tc96/database/stores`):
  - Cada store implementa uma porta de um domínio e importa dele só os tipos.
  - Seleciona as colunas públicas pelo nome, com `satisfies Record<keyof User, PgColumn>`, então o typecheck falha quando o store e o contrato divergem.
  - Guarda o SQL inteiro: os filtros por organização, o `for update` em ordem estável e as escritas com colunas nomeadas.
  - Os testes o compõem com os casos de uso reais do domínio, sobre PGlite (`test/stores/`).
- **Tabela de tenant:**
  - É declarada com `tenantTable`, que acrescenta `organizationId`, o índice e a política RLS.
  - Precisa de uma migration à mão com `FORCE ROW LEVEL SECURITY`.
  - O store a lê e grava dentro de `withOrganization(db, organizationId, run)` e filtra pela organização também. A RLS é a segunda linha, e o domínio não sabe que ela existe.
- **Migrations:** escritas pelo drizzle-kit, só para frente, aplicadas antes da api subir e nunca pelo processo da api.
- **Contrato contra tabela:** como o contrato é escrito à mão, um teste da infra o compara com a tabela. Cada chave da resposta tem de ser uma coluna com o mesmo tipo e a mesma nulidade, e as colunas deixadas de fora ficam fixadas.

Importar `@tc96/database` não abre conexão. Só a raiz de composição chama `createDb(url)`, com a URL do próprio env, e entrega o banco aos stores.

---

## 9. Os apps

Um app é um adaptador fino para o seu runtime: recebe o mundo de fora, compõe e apresenta. O que o produto decide sobre os dados mora no domínio. Toda capacidade mora no mesmo caminho em todo app (`src/features/<capacidade>/`), e o que não conhece capacidade fica na camada genérica do app.

**api** (`apps/api`, Elysia):
- `src/index.ts` é a raiz de composição do processo: lê o env, abre o banco, monta o Better Auth e os senders de e-mail.
- `src/app.ts` monta os stores sobre esse banco e os entrega aos módulos. `type App` sai daqui para os clientes.
- `src/features/<capacidade>/` tem `index.ts` e `model.ts`. É o mesmo nome de pasta do admin e da web.
  - O `index.ts` é o módulo do Elysia, só com as rotas. Cada handler valida pelo model, chama um caso de uso com a porta e traduz a resposta num status. O que outra feature lê (o model de users, que o `/me` usa) sai também por ele, porque uma feature só é alcançada de fora pelo `index.ts`.
  - O `model.ts` reúne os schemas do contrato, mais o parâmetro de rota, que é assunto só dessa porta HTTP.
  - Nenhuma feature importa `@tc96/database`.
- `src/utils/` guarda o que não conhece capacidade (Problem Details, OpenAPI, e-mail).
- Toda rota exige sessão (`{ auth: true }`) ou uma permissão (`{ permission: { resource, action } }`), que também resolve a organização ativa. A lista de rotas públicas é fechada e testada.
- Todo erro sai em Problem Details (RFC 9457).

**admin** (`apps/admin`, TanStack Start), com a mesma estrutura de cliente da web:

```
apps/admin/src/
├── routes/                    as rotas do TanStack Router: o loader e a página que a rota monta; sem decisão
│   ├── __root.tsx             o documento
│   └── _authed/               as rotas privadas, sempre na forma de pasta
│       ├── route.tsx          o layout da pasta: exige a sessão e monta o AdminShell em volta das telas
│       ├── index.tsx          a home: volta, uma vez, à página que tinha sido pedida
│       ├── users/             index.tsx (a lista), $id.tsx (um)
│       └── tasks/             index.tsx, $id.tsx
├── layouts/
│   ├── admin-shell.tsx        a moldura que fica entre as telas: marca, seções, conta; não conhece capacidade
│   └── workspace-layout.tsx   o WorkspaceLayout do @tc96/ui com as palavras do admin, sem cabeçalho próprio
├── features/<capacidade>/     a pasta de uma feature (seção 10)
├── config/
│   ├── constants.ts           FIRST_PAGE, a busca com que uma lista abre
│   ├── navigation.ts          as seções do AdminShell, na ordem em que aparecem
│   └── vocabulary.ts          só as palavras que layouts e features dividem: o shell, a navegação, o acesso negado
└── server/env.ts              a única leitura do ambiente, só dentro de handlers do servidor
```

- **Rota, shell e página.** A rota privada `_authed/route.tsx` exige a sessão e monta o `AdminShell`, a moldura que fica enquanto a pessoa navega: a marca, as seções de `config/navigation.ts` e a conta. Cada rota filha só carrega os dados (o loader chama uma server function) e monta a página da feature com o que veio. A página escolhe o estado e envolve o `WorkspaceLayout`, que desenha o título e o aviso e provê o store.
- **A forma de pasta.** Uma página privada nova entra em `routes/_authed/`, na forma de pasta: `<capacidade>/index.tsx` para a lista, `<capacidade>/$id.tsx` para um, o layout de uma pasta no `route.tsx` dela, nunca um nome com ponto como `tasks.index.tsx`. Uma página pública fica fora de `_authed/`. O `test/routes.test.ts` falha nos dois casos.
- **`server/` é a porta do navegador, `api/` fala com o `apps/api`.** Uma server function (`createServerFn`) mora em `features/<capacidade>/server/`: valida a própria entrada, grava os cabeçalhos da resposta e chama uma função de `api/`. Em `api/` ficam funções comuns, que chamam o api pelo client Eden server-only ou por `fetch` e traduzem a resposta (um 403 vira `Forbidden`, um 404 vira `null`). O navegador nunca chama `api/`.
- **Uma página por estado.** A resposta do loader decide: um 403 é a página de erro (com o motivo, AUTHZ-01), `null` é a página de erro de não encontrado, uma lista vazia é a página vazia (users não tem: quem lista os membros é um deles), e o resto é a própria tela. Uma falha que o loader lança vira a página de erro com "Tentar de novo", pelo `errorComponent` da rota.
- **O aviso pelo layout.** O formulário de criar e a caixa de concluir postam o aviso com `useWorkspace(seletor)` e recarregam a rota (`router.invalidate()`). A `TasksPage` envolve os estados num `WorkspaceProvider`, então o aviso que a página vazia posta continua quando a rota recarrega e a lista toma o lugar dela.
- **As palavras.** As de uma capacidade ficam no `vocabulary.ts` da feature (`tasksVocabulary`, `usersVocabulary`, `authVocabulary`), ao lado do `index.ts` e fora dele; o `config/vocabulary.ts` guarda só as que layouts e features dividem.
- O client da api (Eden, tipado por `type App`) é server-only, porque o endereço da api nunca vai ao navegador. Ele mora em `features/users/`, e tasks o importa pelo barrel de users, com o leitor do 403 e o conteúdo de acesso negado (`NoPermission`); com um terceiro consumidor, eles vão para `features/core/`.

**web** (`apps/web`, Astro com ilhas React): o site público, as páginas de auth e as telas de tasks. É um site estático: o build renderiza cada página, e os dados chegam no navegador.

```
apps/web/src/
├── pages/                     as rotas do Astro: uma URL, um layout de documento e a página da feature (uma ilha); sem lógica
├── layouts/                   os layouts deste app; nunca uma capacidade
│   ├── auth-layout.astro      o documento das telas de auth
│   ├── app-layout.astro       o documento das telas com sessão
│   └── workspace-layout.tsx   o WorkspaceLayout do @tc96/ui com a marca e as palavras da web
├── features/<capacidade>/     a pasta de uma feature (seção 10)
├── hooks/                     hooks que não conhecem capacidade (use-hydrated)
├── config/
│   ├── constants.ts           valores fixos: tamanho de página, rotas
│   ├── vocabulary.ts          as palavras do produto, por capacidade e por layout
│   └── <o-que-configura>.ts   outra configuração estática, nomeada pelo que configura
├── components/                componentes sem capacidade, usados por duas ou mais features
└── env.ts                     a única leitura do ambiente
```

- **Rota, página e layout.** A rota do Astro (`src/pages/tasks/index.astro`) só monta: o documento (`app-layout.astro`) e a página da feature (`TasksPage`, com `client:load`). A página é a tela de **um estado** da capacidade e envolve um layout. O layout desenha a moldura (a marca, o título, a região de aviso) e provê o que as telas dentro dele compartilham.
- **Uma página por estado.** As páginas de tasks são `tasks-page` (a lista), `task-single-page` (uma task), `tasks-empty-page` (nenhuma ainda) e `task-error-page` (o pedido falhou). A página da lista e a da task única chamam o hook da feature e devolvem, pela resposta, a página de erro, a vazia, ou a própria tela. Toda página envolve o layout, então todo estado tem a moldura.
- **O layout provê por contexto.** O `WorkspaceLayout` cria o store dele (zustand) quando monta e o passa por contexto. Qualquer componente dentro lê ou escreve pelo hook `useWorkspace(seletor)`: o formulário de criar posta "Task criada." e o layout mostra o aviso. O store é um por layout montado, nunca um singleton de módulo, então duas ilhas ou dois testes nunca dividem estado. O layout não conhece capacidade: o que a moldura mostra chega da página, por prop.
- **O store que atravessa os estados.** Quando um estado pode tomar o lugar de outro com a pessoa na tela, como a lista que substitui a página vazia depois da primeira task, a página que escolhe o estado envolve as páginas num `WorkspaceProvider`. O provider cria um store quando monta, e todo `WorkspaceLayout` dentro dele usa esse store em vez de criar o próprio. Assim o aviso postado num estado aparece no próximo.
- **Onde mora um layout.** Um layout de um app mora em `apps/<app>/src/layouts/`. Um layout usado por dois apps vai para o `@tc96/ui`, em `src/layouts/`, e continua sem conhecer capacidade nem app. Foi o que aconteceu com o `WorkspaceLayout` (`@tc96/ui/layouts/workspace-layout`, com o store em `workspace-store.ts`), quando o admin passou a usá-lo além da web. Ele recebe o cabeçalho e as palavras por prop, e cada app mantém em `src/layouts/workspace-layout.tsx` um layout fino que o envolve com a própria marca e o próprio vocabulário: a web põe a marca acima do título, e o admin não põe nada, porque o `AdminShell` já desenha a marca.
- **`config/` é só valor estático.** `constants.ts` guarda os valores fixos (`TASKS_PAGE_SIZE`, `ROUTES`), `vocabulary.ts` guarda as palavras de cada tela (a web guarda todas ali, por enquanto), e outra configuração ganha um arquivo nomeado pelo que configura. Nenhuma tela escreve uma palavra ou um caminho no próprio código. O ambiente não entra aqui: ele é lido só em `env.ts`.
- **`hooks/` é o que não conhece capacidade.** Um hook que lê dados ou regras de uma capacidade fica na feature dela; um hook que não conhece nenhuma, como o `use-hydrated` (se a ilha já hidratou), mora em `src/hooks/`, mesmo com um consumidor só.
- **A api pelo navegador.** O client Eden da feature de tasks manda o cookie da sessão (`credentials: 'include'`), e a api aceita a origem da web. Sem sessão, a página de erro leva para o login. Como o site é estático, a task única lê o id da query (`/tasks/detail?id=7`) depois da hidratação.
- As páginas de auth renderizam os blocos de auth do `@tc96/ui` e chamam `@tc96/auth-actions` direto. Depois do login, a web vai sempre para a home do admin, que lê do próprio cookie a página que tinha sido pedida.

---

## 10. A feature por dentro

A pasta `features/<capacidade>/` de um cliente é o lado do app de uma capacidade. Por dentro, ela se organiza pelo papel de cada arquivo, e o vocabulário completo de uma feature madura é este:

```
features/<capacidade>/
├── server/          admin: as server functions, a porta do navegador para o servidor do admin
├── api/             admin: as chamadas ao apps/api; web: o client Eden e as chamadas do navegador
├── components/      a UI da capacidade, com props explícitas
├── hooks/           a lógica de interação da capacidade (web: a busca e o estado de uma tela)
├── lib/             funções puras da capacidade
├── pages/           uma página por estado da tela, cada uma envolvendo um layout
├── vocabulary.ts    admin: as palavras da capacidade, fora do index.ts
└── index.ts         a porta: o que as rotas montam e chamam. O resto é privado.
```

- **A feature nasce com `index.ts` e nada mais.** Cada subpasta abre no mesmo commit do primeiro arquivo que pertence a ela. Uma pasta vazia anuncia uma estrutura que não existe, e um esqueleto pronto empurra quem chega depois a preencher os buracos só porque eles estão ali. Por isso nenhum gerador cria as subpastas de antemão.
- **O `index.ts` é o contrato.** Ele declara a superfície pública da feature: as páginas que as rotas montam, as server functions que os loaders chamam e o que outra feature reusa (no admin, o client da api e o leitor do 403, que tasks importa de users). Ele só reexporta, sem lógica nem efeito colateral, e com `export * from './<arquivo>'`, nunca `export { x } from`, porque o Bun pode descartar do bundle o módulo atrás de um reexport nomeado.
- **Dentro da feature, imports relativos; entre features, pelo `index.ts`.** Uma feature nunca importa o próprio barrel, e de fora ninguém alcança um arquivo interno dela (B15). Uma aresta entre irmãs é contada: com o terceiro consumidor, a peça compartilhada sai para um lugar comum.
- **A camada genérica não conhece capacidade.** `src/components/`, `src/hooks/`, `src/layouts/` e `src/config/` servem qualquer feature e nunca importam uma; a direção é sempre `rota → feature → genérico`.
- **Os testes ficam em `test/` do app**, não ao lado do arquivo. Um teste pode importar um módulo privado de uma feature, porque prova o que ela faz por dentro, e nunca entra no barrel.
- **Os nomes dizem o domínio.** Um arquivo é nomeado pelo que trata (`task-create-form.tsx`, `list-tasks.ts`), nunca `types.ts` ou `helpers.ts`, e sem alias de `paths` no tsconfig.

Uma funcionalidade nova acrescenta arquivos a essas pastas e, quando precisa, um export ao `index.ts`; ela nunca abre uma pasta com o próprio nome.

---

## 11. Fronteiras

Uma fronteira é onde uma unidade para. Cada uma tem um jeito legal de ser cruzada:

| Fronteira | Entre | Cruzada por | Nunca por |
| --- | --- | --- | --- |
| **Capacidade** | duas famílias (`users`, `tasks`, `auth`) | a composição no app: o api passa a um caso de uso o que o outro domínio produz, por injeção, ou uma porta que um declara e o app preenche com o caso de uso do outro | um import de uma família na outra; a tabela ou o store da outra |
| **Camada** | domínio, infra, apps | a direção da seção 2 | domínio importando infra; um pacote importando um app |
| **App** | api, admin, web | `import type { App }` | qualquer import de runtime |
| **Processo** | servidor e navegador | tipos, contratos isomórficos, HTTP | infra, segredos, o client server-only da api; o admin e a web proíbem `@tc96/database`, `@tc96/auth-config` e `@tc96/auth-api` no `tc96.forbidden` |
| **Porta de entrada da unidade** | dentro e fora de um workspace ou feature | o `exports` do pacote; o `index.ts` da feature | um caminho fundo; um import relativo que sai do workspace |

Uma aresta entre irmãos (uma feature do admin usando outra) passa pelo `index.ts` e é contada: com o terceiro consumidor, a peça compartilhada sai para um lugar comum (`features/core/` no admin) e as arestas diretas caem.

---

## 12. O caminho de um pedido

Listar os usuários da organização no admin:

```
 navegador ─► apps/admin  routes/_authed/users/index.tsx    validateSearch: listUsersQuery (contrato)
                          │ _authed/route.tsx: beforeLoad → GET /me do api   sem sessão → /sign-in da web
                          │ loader → server function de features/users/server (valida de novo com o contrato)
                          │ features/users/api: client Eden server-only, com o cookie do visitante
                          ▼ HTTP
              apps/api  features/users                       permission: user:list → organizationId
                          │                                 valida (listUsersQuery)
                          │ listUsers(users, { organizationId, ...query })   users: o store do app.ts
                          ▼
              packages/core/users  use-cases                a regra; pede os dados pela porta UsersGateway
                          ▼
              packages/infra/database  stores/users         select só das colunas públicas, só dos membros da organização
                          ▼
              Postgres
```

Para uma capacidade de tenant, o store de `tasks` abre `withOrganization` antes do select, e a RLS confere a organização no banco.

---

## 13. Uma funcionalidade de ponta a ponta

[TASKS-01](../.specs/features/TASKS-01-tasks/spec.md): *um membro da organização ativa lista as tasks dela, cria uma com título e a marca como concluída ou não*. Ela cai inteira na coluna `tasks` e não cria pasta com o nome da funcionalidade:

| Nó | Arquivo | O que fez |
| --- | --- | --- |
| Tabela e migrations | `packages/infra/database/src/schemas/tasks.ts`, `drizzle/0004_tasks.sql`, `0005_tasks_force_rls.sql` | tabela de tenant com RLS forçada |
| Contrato | `packages/core/tasks/src/contract.ts` | `createTaskBody`, `updateTaskBody`, `taskResponse` (sem `organizationId`), `listTasksQuery`, `taskPage` |
| Porta | `packages/core/tasks/src/gateway.ts` | `TasksGateway`: `create`, `list`, `update` |
| Casos de uso | `packages/core/tasks/src/use-cases.ts` | `createTask`, `listTasks`, `updateTask` |
| Store | `packages/infra/database/src/stores/tasks.ts` | implementa a porta, com `withOrganization` em cada chamada |
| Permissão | `packages/auth/schemas/src/access/` | recurso `task` (`list`, `create`, `update`) para os três papéis |
| Composição | `apps/api/src/app.ts` | `createTaskStore(db)` entregue ao módulo |
| Rotas | `apps/api/src/features/tasks/` | `GET /tasks`, `GET /tasks/:id`, `POST /tasks`, `PATCH /tasks/:id` |
| Tela do admin | `apps/admin/src/features/tasks/`, `src/routes/_authed/tasks/index.tsx` | lista, criar, concluir |
| Telas da web | `apps/web/src/features/tasks/pages/`, `src/pages/tasks/` | `tasks-page`, `task-single-page`, `tasks-empty-page`, `task-error-page`, no `WorkspaceLayout` |

Ela tocou uma outra família num ponto: a matriz de permissões de auth, que é onde os recursos e os papéis moram. Nenhum pacote de `tasks` importa auth: o módulo da api declara a permissão, e o macro de auth resolve a organização.

---

## 14. Uma capacidade nova

1. **Decidir que é uma capacidade.** É um substantivo do negócio, com dados que nenhuma outra grava, regras próprias, e sobrevive a um redesenho das telas. Se não passar nisso, é uma funcionalidade de uma capacidade que já existe. Capacidade nova é decisão do dono.
2. **Especificar** a primeira funcionalidade em `.specs/features/<ID>/`.
3. **Domínio** em `packages/core/<capacidade>`: contrato, porta, regras se houver, casos de uso e testes sobre uma porta em memória.
4. **Tabela e store** em `@tc96/database`, com os testes do store pelos casos de uso reais e a capacidade no teste de contrato contra tabela.
5. **Api:** o módulo com `index.ts` e `model.ts`, e o store montado no `app.ts`. **Admin e web:** a feature com a mesma chave, nascida só com `index.ts` (seção 10).
6. `bun install`, `bun run lint:generate` e `bun run check`.

O README tem o passo a passo com os caminhos.

---

## 15. Como a arquitetura é verificada

Uma fronteira que ninguém verifica é uma convenção, e convenção falha com o tempo. O `bun run check` é o portão, e o CI o roda em todo pull request. Onde cada teste mora e o que ele prova está em [`TESTING.md`](TESTING.md); o resumo:

| O que é provado | Por quem |
| --- | --- |
| A direção entre kinds, as famílias isoladas, os imports declarados, o grafo sem ciclo (devDependencies incluídas), a plataforma de cada entrada, o que cada app proíbe, a porta de entrada das features | `packages/tooling/boundaries`, sobre o repositório real e sobre fixtures que provam cada recusa |
| O kind e a família de cada workspace | `packages/tooling/package-checks/test/manifest.test.ts` |
| A lista pública de cada entrada de `contract`, `sdk` e `client` | `test/entries.test.ts` de cada pacote, com `checkEntries` |
| O contrato à mão bate com a tabela, e uma coluna nova não passa sem decisão | `packages/infra/database/test/contracts.test.ts` |
| O que sai é a lista decidida | `test/public-fields.test.ts` de cada domínio, e os testes dos stores |
| As regras de negócio, sem banco | `test/rules.test.ts` e `test/use-cases.test.ts` de cada domínio |
| O SQL com as regras reais, os locks em ordem estável e a RLS como o role da aplicação | `packages/infra/database/test/stores/` |
| Toda tabela de negócio é de tenant e isolada | `packages/infra/database/test/tenancy.test.ts` |
| Toda rota exige sessão, salvo a lista pública | `apps/api/test/route-inventory.test.ts` |
| O comportamento de cada rota, por papel e por organização | `apps/api/test/*.test.ts`, pelo Eden, em processo |
| Toda página privada do admin está em `routes/_authed/`, na forma de pasta | `apps/admin/test/routes.test.ts` |

---

## 16. Decisões

| ADR | Decide | Status |
| --- | --- | --- |
| [0003](../.specs/adr/0003-auth-package-family-forms-are-core.md) | a família de auth, com os formulários como parte dela | aceita |
| [0004](../.specs/adr/0004-native-bun-toolchain-rules-as-tests.md) | as regras de fronteira como testes, no toolchain do Bun | aceita |
| [0006](../.specs/adr/0006-monorepo-kinds-manifest-and-tooling.md) | o manifesto `tc96` (família, kind, plataforma) e o tooling | aceita, refinada pelas 0007, 0011 e 0012 |
| [0007](../.specs/adr/0007-tc96-mono-as-kickoff-template.md) | o tc96-mono como template de partida | aceita |
| [0008](../.specs/adr/0008-bun-runtime-and-toolkit-in-the-template.md) | o Bun como runtime e toolkit | aceita |
| [0009](../.specs/adr/0009-react-rules-without-bun-lint.md) | as regras de React sem `bun lint` | aceita |
| [0010](../.specs/adr/0010-shared-dependencies-in-the-root-catalog.md) | as dependências compartilhadas no `catalog` da raiz | aceita |
| [0011](../.specs/adr/0011-domain-ports-infra-adapters.md) | o domínio declara portas; a infra as implementa | aceita |
| [0012](../.specs/adr/0012-browser-suite-in-apps.md) | a suíte de navegador mora em `apps/playwright`, como runner | aceita |

As ADRs 0001, 0002 e 0005 são do modelo anterior, de pacotes publicados, substituído pela 0007. A [`.specs/TEMPLATE.md`](../.specs/TEMPLATE.md) registra a taxonomia do template.

---

## 17. Limites conhecidos

- **Tasks, uma `withOrganization` por chamada.** Um caso de uso de tasks com várias operações atômicas ainda não cabe na porta. Quando aparecer, a porta ganha um `transaction`, como a de users.
- **Todos os stores em `@tc96/database`.** Toda tabela já mora ali, então todo domínio aponta para o mesmo pacote. Um pacote de stores por domínio só vale quando houver uma responsabilidade nova que o justifique.
- **O client da api do admin em `features/users/`.** Com dois consumidores, ele fica onde nasceu e é importado pelo barrel; com o terceiro, sai para `features/core/`.
- **Recursos de trabalho em auth.** A escolha da organização ativa numa sessão nova prefere a organização onde o papel gerencia algo, e ignora `task` por uma lista em `@tc96/auth-config`. Se surgirem mais recursos de trabalho, a lista pode virar um campo da matriz de permissões.
- **O login da web volta para o admin.** A página de erro de tasks leva ao login sem sessão, mas o login só volta para o admin, então não volta sozinho para `/tasks` da web.
- **Fronteiras dentro de um app.** O teste de fronteira cerca as features de topo dos três apps, mas ainda não `src/hooks/`, `src/lib/`, `src/utils/`, `src/layouts/` e `src/config/`, nem features aninhadas. Que um layout não conheça capacidade é, por enquanto, revisão.
- **O que o `@tc96/boundaries` não lê.** Ele lê um arquivo `.astro` só pelo frontmatter e não lê arquivos de configuração (`vite.config.ts`, `astro.config.mjs`, `drizzle.config.ts`); o README dele lista os limites.
