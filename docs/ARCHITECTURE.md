# Arquitetura do tc96-mono

Este documento é a **fonte única da arquitetura** do template: o mapa do repositório, como o código é cortado, os kinds e o que cada um importa, onde vai um código novo, o formato de cada unidade e a estrutura de feature dos apps. Ele explica o desenho e o porquê, e nenhum outro arquivo o repete:

- o [`AGENTS.md`](../AGENTS.md) guarda o operacional (comandos, versões, convenções de arquivo, env, testes) e aponta para cá;
- o [README do `@tc96/boundaries`](../packages/tooling/boundaries/README.md) diz, ao pé da letra, o que cada regra de fronteira (B1 a B16) recusa, porque é ele que as prova como teste;
- as decisões, com o contexto e o custo de cada uma, ficam nas ADRs de [`.specs/adr/`](../.specs/adr/) e na taxonomia de [`.specs/TEMPLATE.md`](../.specs/TEMPLATE.md), seção 5. Quando este documento e uma decisão aceita divergirem, vale a decisão, e este documento é o que precisa ser corrigido.

**Como decidir.** Este documento diz o que o repositório é; o procedimento de decisão está em duas skills, que citam os IDs `ARCH-*` e `ARCH-APP-*` de um catálogo de fora:

| A pergunta é… | Skill |
| --- | --- |
| de qual capacidade é isto? onde cai esta funcionalidade entre os workspaces? é uma capacidade nova? como uma capacidade usa outra? | `/tc96:arch-monorepo` |
| onde vai esta rota, esta tela, este hook, o client da api, dentro de `apps/api`, `apps/admin` ou `apps/web`? | `/tc96:arch-app` |
| em que subpasta de `features/<capacidade>/` vai este arquivo? | `/tc96:react-structure` |

Onde os nomes de arquivo das skills diferem dos deste repositório, vale o deste documento ([seção 1.1](#11-os-nomes-das-skills-e-os-deste-repositório)). Os IDs de fora não entram em comentário de código (`AGENTS.md`, "Comments").

## Sumário

1. [Vocabulário](#1-vocabulário)
2. [A forma](#2-a-forma)
3. [Verticalidade: uma coluna por capacidade](#3-verticalidade-uma-coluna-por-capacidade)
4. [Kinds e direção das dependências](#4-kinds-e-direção-das-dependências)
5. [O domínio por dentro](#5-o-domínio-por-dentro)
6. [A infra por dentro](#6-a-infra-por-dentro)
7. [Os apps](#7-os-apps)
8. [Fronteiras](#8-fronteiras)
9. [O caminho de um pedido](#9-o-caminho-de-um-pedido)
10. [Uma funcionalidade de ponta a ponta](#10-uma-funcionalidade-de-ponta-a-ponta)
11. [Uma capacidade nova](#11-uma-capacidade-nova)
12. [Como a arquitetura é verificada](#12-como-a-arquitetura-é-verificada)
13. [Decisões](#13-decisões)
14. [Limites conhecidos](#14-limites-conhecidos)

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
| **Kind** | O tipo de um workspace, declarado no campo `tc96` do `package.json`: diz onde o código roda e quem pode importá-lo. | `app`, `domain`, `infra`, `contract`, `sdk`, `client`, `ui`, `runner`, `kit` (seção 4). |
| **Família** | O grupo de workspaces de uma capacidade, declarado no campo `tc96.family`. Duas famílias nunca se importam. | `users`, `tasks`, `activity`, `jobs`, `auth`; `null` no que não tem capacidade (infra, ui, tooling, apps). |

A pasta `features/` de um app guarda **capacidades**, não funcionalidades: `apps/admin/src/features/tasks/` é o lado do admin da capacidade `tasks` e nunca fecha. Uma funcionalidade aparece no nome dos arquivos (`task-create-form.tsx`), dos casos de uso (`updateTask`), das rotas (`PATCH /tasks/:id`) e na spec, nunca como pasta.

### 1.1 Os nomes das skills e os deste repositório

As skills `/tc96:arch-monorepo` e `/tc96:arch-app` descrevem a mesma forma com outros nomes de arquivo. Aqui vale a coluna da direita:

| Na skill | Neste repositório |
| --- | --- |
| `<c>.contract.ts`, `<c>.gateways.ts`, `<c>.rules.ts`, `<c>.use-cases.ts` | `packages/core/<c>/src/contract.ts`, `gateway.ts`, `rules.ts`, `use-cases.ts` |
| `<c>.refusals.ts` no domínio | a recusa é o valor de retorno do caso de uso (uma string, seção 5), sem arquivo próprio |
| `exports` `.`, `./contract`, `./gateways` | `.` e `./contract` |
| o store em `packages/infra/database/src/<c>/` | `src/schemas/<c>.ts` (a tabela) e `src/stores/<c>.ts` (o store) |
| o módulo do servidor: `<c>.routes.ts`, `<c>.refusals.ts`, `index.ts` | `apps/api/src/features/<c>/index.ts` (as rotas e a tradução de cada recusa num status) e `model.ts` (os schemas que a rota valida) |
| o portão por Biome | `@tc96/boundaries`, testes sobre o repositório real (ADR-0004); o `[lint]` gerado do `bunfig.toml` fica pronto para o `bun lint` |
| `core/shared`, a peça que o terceiro consumidor tira do lugar | ainda não existe entre pacotes; no admin, `features/core/` (seção 8) |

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

### 2.1 O mapa do repositório

```
apps/                       o que roda: os apps (kind app; entre apps, só import type) e a suíte de navegador (ADR-0012)
  api/                      @tc96/api         Elysia, :3001; a raiz de composição (env, banco, auth)
  admin/                    @tc96/admin       TanStack Start, :4000; fala com a api pelo Eden (type App)
  web/                      @tc96/web         Astro, :3000; o site público e as páginas de auth
  playwright/               @tc96/playwright  runner: a suíte Playwright sobre os três apps, fora do portão
packages/
  core/                     kind domain, uma família por pasta
    users/                  @tc96/users       os membros de uma organização: contrato, porta, regras, casos de uso
    tasks/                  @tc96/tasks       as tasks da organização, uma tabela de tenant (TASKS-01)
    activity/               @tc96/activity    a trilha append-only do que aconteceu com um registro, diffFields
    jobs/                   @tc96/jobs        a fila de jobs no Postgres: enfileirar, pegar, repetir, limpar
  infra/                    kind infra: técnico, sem regra de negócio
    database/               @tc96/database       as tabelas, os stores que implementam as portas, migrations, seeds, createDb, o banco de teste
    env/                    @tc96/env            createEnv e as formas de env
    observability/          @tc96/observability  logs, traces, auditoria
    helpers/                @tc96/helpers        funções puras, importadas por arquivo (datas, dinheiro, CPF/CNPJ, cifra)
    vocabulary/             @tc96/vocabulary     os textos pt-BR de datas e prazos, importados por arquivo
    resend/                 @tc96/resend         o client do Resend sobre fetch
    storage/                @tc96/storage        o client do Cloudflare R2 sobre Bun.S3Client
    ai/                     @tc96/ai             o gateway de modelos sobre o AI SDK; ./testing: createMockAi
  auth/                     a família de auth, como fonte
    schemas/                @tc96/auth-schemas   contract  ./validators, ./env, ./access (isomórficos): os papéis e a matriz de permissões
    config/                 @tc96/auth-config    sdk       createAuth, authEnv, accessControl, accessRoles
    api/                    @tc96/auth-api       sdk       o authPlugin do Elysia (macros auth e permission)
    actions/                @tc96/auth-actions   client    . (navegador); ./server (servidor: proxyAuthRequest, fetchSessionUser, loginUrl, safeRedirect)
    hooks/                  @tc96/auth-hooks     client    . (navegador): createAuthClient e os hooks React
  ui/                       @tc96/ui      ui (navegador): os componentes COSS, como fonte
  utils/                    @tc96/utils   ui (isomórfico): cn e helpers pequenos
  config/                   @tc96/config  kit: o tsconfig compartilhado, só estático
  tooling/                  nunca importado por código de app
    affected-tests/         runner: test:affected e ci:plan
    boundaries/             runner: as regras de dependência; gera o [lint] do bunfig.toml
    package-checks/         kit: o leitor do manifesto, as varreduras de import e plataforma, checkEntries
    test-kit/               kit: createPgliteDb, os preloads de happy-dom e Testing Library
    template/               runner: template:init e template:check
    env-leak-check/         runner: builda admin e web e falha com uma variável de servidor no bundle do cliente
    dev-proxy/              runner: o layout de hosts de produção em tc96.localhost para o dev local
    lint-rules/             kit: o plugin oxlint das regras do próprio repositório
```

O `workspaces` do `package.json` da raiz lista `apps/*`, `packages/auth/*`, `packages/config`, `packages/core/*`, `packages/infra/*`, `packages/tooling/*`, `packages/ui` e `packages/utils`; todo `package.json` de `apps/*` e `packages/**` é um deles (B1). Não há pasta `scripts/`: tooling do repositório é um workspace em `packages/tooling/*`.

---

## 3. Verticalidade: uma coluna por capacidade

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

## 4. Kinds e direção das dependências

Todo workspace declara o kind no campo `tc96` do `package.json` (ADR-0006, refinada pela taxonomia de `.specs/TEMPLATE.md` seção 5), e o `@tc96/boundaries` prova as regras como testes:

```jsonc
"tc96": {
  "family": "auth",                                     // obrigatório e explícito: null num workspace sem família
  "kind": "client",                                     // um dos nove kinds
  "platform": { ".": "browser", "./server": "server" }, // um por entrada de exports; obrigatório em contract, sdk e client
  "forbidden": ["@tc96/ui"]                             // nomes npm que este workspace nunca importa, subpaths incluídos
}
```

| Kind | O que é | Exemplo | Pode importar |
| --- | --- | --- | --- |
| `app` | Um processo que sobe: rotas, páginas, a raiz de composição. | `@tc96/api`, `@tc96/admin`, `@tc96/web` | todo kind menos `app` e `runner`; outro app só com um `import type` inteiro (o admin pega `type App` do api) |
| `domain` | As regras de uma capacidade que a api serve: contrato, porta, regras, casos de uso. Não conhece tabela (ADR-0011). | `@tc96/users`, `@tc96/tasks` | `contract`; nunca `infra`, nem como tipo |
| `infra` | O técnico, sem regra de negócio: o modelo de persistência e os stores, env, observabilidade. | `@tc96/database`, `@tc96/env` | `infra` abaixo; um `domain` só com `import type`, declarado em `devDependencies` (o store implementa a porta); nunca `contract`, `sdk`, `client`, `ui` |
| `contract` | Formas isomórficas que os dois lados da api compartilham, só sobre `zod`. | `@tc96/auth-schemas` | nenhum workspace; só bibliotecas isomórficas |
| `sdk` | O código de uma família que roda dentro do processo da api. | `@tc96/auth-config`, `@tc96/auth-api` | `contract`, `sdk` abaixo na família; `infra` só com `import type`, em `devDependencies` (as tabelas chegam por injeção) |
| `client` | O código de uma família que fala com a api por HTTP: entradas de navegador e de servidor de app. | `@tc96/auth-actions`, `@tc96/auth-hooks` | `contract`, `client` abaixo na família |
| `ui` | Apresentação como fonte, importada só por apps. | `@tc96/ui`, `@tc96/utils` | `ui` abaixo; só um `app` (ou `runner`) importa um `ui`, e um client recebe a UI por injeção |
| `runner` | Um processo próprio que age sobre o repositório; ninguém o importa. | `@tc96/boundaries`, `@tc96/template` | todo kind menos `app` e `runner` |
| `kit` | Configura ou testa; devDependency de quem não é tooling, importado só de `test/**`. | `@tc96/test-kit`, `@tc96/config` | `contract`, `kit` |

A plataforma é declarada por entrada de `exports`, porque um client pode ter uma entrada de navegador e uma de servidor. O `@tc96/ui` não declara nenhuma: os `exports` dele são curingas (`./*`) que não nomeiam um arquivo.

| Plataforma | Não pode usar |
| --- | --- |
| `isomorphic` | `node:*` e built-ins do Node sem prefixo (`fs`), `bun`, `Bun.*`, `window`, `document`, React |
| `browser` | `node:*` e built-ins do Node sem prefixo, `bun`, `Bun.*` |
| `server` | `window`, `document`, React |

Além da matriz, valem para todo workspace: todo import é declarado e o grafo declarado é acíclico, `devDependencies` incluídas; `sdk` e `client` nunca se importam; nenhum arquivo importa um pacote de outra família (as famílias se compõem no app, por injeção: `createAuth(db, { schema })`); um import relativo nunca sai do workspace; o que um app proíbe em `tc96.forbidden` é o que pertence a outro processo; e `test/**` responde às mesmas regras, com três exceções. O que cada regra recusa, uma a uma (B1 a B16, incluindo o catálogo da raiz, ADR-0010, e a higiene da raiz), está no [README do `@tc96/boundaries`](../packages/tooling/boundaries/README.md); este documento não as repete.

### 4.1 Onde vai um código novo

O kind responde onde o código roda e quem pode importá-lo. Em ordem, a primeira pergunta que disser sim decide:

1. **Uma rota, uma página, uma tela ou a ligação do processo?** O app, em `apps/<app>/src/features/<capacidade>/`, com o mesmo nome de pasta em todo app (seção 7). Fica ali até aparecer um segundo consumidor.
2. **Um componente visual ou um helper de estilo que os apps dividem?** Um `ui`: `@tc96/ui`, ou `@tc96/utils` para helpers isomórficos. Uma família nunca o importa: ela recebe os componentes por injeção.
3. **Um processo próprio, rodado no CI ou na máquina, nunca num app?** Um `runner` em `packages/tooling/<nome>`. A exceção é a suíte de navegador, `apps/playwright`, que dirige os três apps de fora (ADR-0012).
4. **Só configura ou testa?** Um `kit`: `packages/config` se for estático, `packages/tooling/<nome>` se for genérico.
5. **Técnico, sem regra de negócio (um client, env, logs), uma tabela, ou o SQL atrás de uma porta?** `infra` em `packages/infra/<nome>`; toda tabela mora em `@tc96/database` (`src/schemas`) e todo store em `src/stores` (seção 6).
6. **As regras de uma entidade que a api serve?** Um `domain` em `packages/core/<entidade>` (seção 5).
7. **Uma capacidade que atravessa a api e os clientes, como auth?** Uma família em `packages/<família>/*`, por responsabilidade: o que os dois lados dividem vai para o `contract`; o que roda no processo da api, para um `sdk`; o que fala com a api por HTTP, para um `client` (entrada `.` no navegador, `./server` no servidor de um app; o estado React em `hooks`).
8. **Usado por um pacote só?** Fica nele, e se muda quando aparecer o segundo consumidor.

Ao colocar:

- **Estender antes de criar.** Um pacote novo precisa de uma responsabilidade própria. Em auth, `config` compõe o Better Auth e o env dele (`createAuth`, `authEnv`) e `api` o adapta ao Elysia (plugin, macro, Problem Details); `hooks` guarda o estado React, e uma chamada ao client do Better Auth passa antes por uma ação de `actions`, que recebe o client como argumento (`AuthClient`); o hook cria o client e o passa adiante. No tooling vale o mesmo: um modo novo de um runner, ou uma entrada nova de um kit, antes de um workspace novo.
- **Em `@tc96/auth-schemas`,** `./validators`, `./env` e `./access` importam só `zod`; um validador novo entra em `./validators`, num arquivo com nome de domínio. Um tipo novo de forma ganha uma entrada própria, com a sua plataforma.
- **Um processo avulso que abre o banco** (um seed de demonstração, um backfill) é um `runner` em `packages/tooling/<nome>`: é a raiz de composição do próprio processo, chama `createDb` com a URL do próprio `.env` (de um `.env.example` commitado), pode usar os contratos dos domínios e deixa os testes que precisam de banco fora do `test:tooling` ou no PGlite. O seed de desenvolvimento continua sendo o `db:seed` de `@tc96/database`.

---

## 5. O domínio por dentro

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

- **Um pacote de domínio é uma família.** O nome da família é o da pasta (`@tc96/users` é a família `users`). Ele importa só o `contract` da própria família e bibliotecas isomórficas (`zod`); nunca a infra (ADR-0011) nem um pacote de outra família, então dois domínios se compõem no app, por injeção.
- **O contrato é do domínio, e só mora em `contract.ts`.** Os schemas Zod de cada porta de entrada, escritos à mão, cada um com o tipo `z.infer` ao lado; nenhum `types.ts` e nenhum tipo escrito à mão. As regras de forma (trim, tamanho, formato) moram ali. O schema de resposta decide as colunas que saem: o store seleciona exatamente essas chaves, e uma coluna nova da tabela fica privada até alguém decidir. Por ser só Zod, o contrato é isomórfico e pode ir ao navegador (o admin valida a busca de uma rota com ele). O `test/public-fields.test.ts` do domínio fixa os campos públicos.
- **Casos de uso no formato `(porta, input)`.** A porta vem primeiro (`updateUser(users, input)`); a raiz de composição escolhe qual store a preenche.
- **A transação é do caso de uso, pela porta.** Um caso de uso que lê e escreve mais de uma vez abre `transaction(work)` na porta. As regras leem o que foi travado dentro dela, então a regra e a escrita veem o mesmo estado. Nenhum app abre transação.
- **Falha esperada é valor, não exceção.** `undefined` para o que não existe ou não pertence à organização; uma string para uma recusa do negócio (`'owner-only'`, `'last-owner'`). O app traduz cada uma num status HTTP.
- **O domínio não conhece o vocabulário de outra família.** Os papéis (`owner`, `member`) são de auth; um caso de uso de `users` recebe o papel como argumento, e o api passa o valor de `@tc96/auth-schemas/access`.
- **Só o que a porta precisa chega a ela.** Um caso de uso repassa os campos pelo nome (`name: patch.name`), nunca o objeto que veio de fora: um campo que o tipo não permite, posto em runtime, nunca alcança o store.
- **Os testes rodam sem banco,** sobre uma porta em memória que registra as chamadas (`test/memory-gateway.ts` de `@tc96/users`).

`@tc96/users` é o exemplo de identidade entre organizações, com regras de dono e transação com lock. `@tc96/tasks` é o exemplo de capacidade de uma organização (tabela de tenant), sem regras além do contrato.

---

## 6. A infra por dentro

`@tc96/database` é o modelo de persistência:

- **Tabelas** em `src/schemas/` (entrada `@tc96/database/schemas`), só com `drizzle-orm` e `drizzle-orm/pg-core`, sem Zod e sem driver. As tabelas do Better Auth moram aqui como tabelas drizzle comuns (`src/schemas/auth.ts`), e o `createAuth` as recebe por injeção.
- **Stores** em `src/stores/` (entrada `@tc96/database/stores`, `createUserStore(db)`, `createTaskStore(db)`):
  - Cada store implementa uma porta de um domínio e importa dele só os tipos (`import type`, em `devDependencies`).
  - Seleciona as colunas públicas pelo nome, com `satisfies Record<keyof User, PgColumn>`, então o typecheck falha quando o store e o contrato divergem.
  - Guarda o SQL inteiro: os filtros por organização, o `for update` em ordem estável e as escritas com colunas nomeadas.
  - Os testes compõem o store com os casos de uso reais do domínio, no PGlite (`test/stores/`).
- **Tabela de tenant:**
  - É declarada com `tenantTable` de `@tc96/database/tenancy`, que acrescenta `organizationId`, o índice e a política RLS.
  - Precisa de uma migration à mão com `FORCE ROW LEVEL SECURITY`.
  - O store a lê e grava dentro de `withOrganization(db, organizationId, run)` e filtra pela organização também. A RLS é a segunda linha, e o domínio não sabe que ela existe.
  - A api conecta com um role que não é dono nem superusuário (`tc96_api`, membro de `tc96_app`). O `test/tenancy.test.ts` falha para uma tabela sem `organization_id` ou sem política, a menos que ela esteja na allowlist dele com o motivo. O README do pacote tem os passos e os roles.
- **Migrations:** escritas pelo drizzle-kit, só para frente, aplicadas antes da api subir e nunca pelo processo da api (os comandos ficam no `AGENTS.md`, "Database").
- **Contrato contra tabela:** como o contrato é escrito à mão, o `test/contracts.test.ts` o compara com a tabela. Cada chave da resposta tem de ser uma coluna com o mesmo tipo e a mesma nulidade, e uma coluna que o contrato não decidiu falha.
- **Ajudantes de teste** de um serviço de infra moram na entrada `./testing` do próprio pacote (`createTestDb` de `@tc96/database/testing`, que monta um PGlite com as migrations reais). O `@tc96/test-kit` guarda só ajudantes genéricos, que não conhecem workspace. Quem roda um ajudante no PGlite declara `@electric-sql/pglite` em `devDependencies`.

Importar `@tc96/database` não abre conexão. Só a raiz de composição de um app chama `createDb(url)`, com a URL do próprio env, e entrega o banco aos stores. Nenhum pacote de domínio vê o `db`.

---

## 7. Os apps

Um app é um adaptador fino do runtime dele: recebe o mundo de fora, compõe e apresenta. O que o produto decide sobre os dados mora no domínio. A decisão de onde vai uma peça dentro de um app é da `/tc96:arch-app`; esta seção diz como os três apps estão hoje.

### 7.1 api

`apps/api`, Elysia:

```
apps/api/src/
├── index.ts               a raiz de composição do processo: lê o env, abre o banco, monta o Better Auth e os senders de e-mail
├── app.ts                 monta os stores sobre esse banco e os entrega aos módulos; type App sai daqui para os clientes
├── env.ts                 createEnv, com authEnv espalhado
├── auth-options.ts        as opções do Better Auth que vêm do env (cookie de subdomínio, trustedOrigins)
├── features/<capacidade>/
│   ├── index.ts           o módulo do Elysia: as rotas e a tradução de cada recusa num status
│   └── model.ts           os schemas do contrato que a rota valida, mais o parâmetro de rota
└── utils/                 o que não conhece capacidade: problem (Problem Details), openapi, observability, mail
```

- `src/features/<capacidade>/` usa o mesmo nome de pasta do admin e da web: uma capacidade mora no mesmo caminho em todo app. Hoje: `users`, `tasks` e `me` (só `index.ts`, que lê o model de users pelo `index.ts` dele).
  - Cada handler valida pelo model, chama um caso de uso com a porta e traduz a resposta num status. O que outra feature lê sai pelo `index.ts`, porque uma feature só é alcançada de fora por ele.
  - O `model.ts` reúne os schemas do contrato, mais o parâmetro de rota, que é assunto só dessa porta HTTP.
  - Nenhuma feature importa `@tc96/database` nem monta um store: isso é do `app.ts`.
- Auth entra pelo `authPlugin(auth)` de `@tc96/auth-api`, usado no `app.ts` e em cada módulo com rota protegida. Toda rota exige sessão (`{ auth: true }`) ou uma permissão (`{ permission: { resource, action } }`), que também resolve a organização ativa. A lista de rotas públicas é fechada e testada (`test/route-inventory.test.ts`).
- Todo erro sai em Problem Details (RFC 9457).

### 7.2 O que vale para todo app cliente

O admin e a web seguem a mesma forma (`/tc96:arch-app`):

- **A rota só monta.** O arquivo do router (`src/pages/` na web, `src/routes/` no admin) monta um layout de documento e uma página da feature, sem decisão. No admin, o loader põe os dados no cache do TanStack Query e a rota monta a página de rota da feature, que lê esse cache (seção 7.4).
- **Uma página por estado.** Uma tela é uma página por estado (`tasks-page`, `task-single-page`, `tasks-empty-page`, `task-error-page`), cada uma envolvendo um layout, em `features/<capacidade>/pages/`; no admin, a página de rota em `route/` lê o cache e passa props a ela. A resposta decide: um 403 é a página de erro com o motivo (AUTHZ-01), o que não existe é a página de não encontrado, uma lista vazia é a página vazia, e o resto é a tela. Uma falha que o loader lança vira a página de erro com "Tentar de novo", pelo `errorComponent` da rota; no admin, o "Tentar de novo" de tasks e de users marca as queries da feature como velhas e depois chama `router.invalidate()`.
- **O layout desenha a moldura e provê o store por contexto.** Ele cria o store dele quando monta (zustand), nunca um store de módulo, então duas ilhas ou dois testes nunca dividem estado. Não conhece capacidade: o que a moldura mostra chega da página, por prop. Mora em `src/layouts/`, ou no `@tc96/ui` quando um segundo app o usa: foi o que aconteceu com o `WorkspaceLayout` (`@tc96/ui/layouts/workspace-layout`), e cada app mantém em `src/layouts/workspace-layout.tsx` um layout fino com a própria marca e o próprio vocabulário.
- **O store que atravessa os estados.** Quando um estado toma o lugar de outro com a pessoa na tela (a lista que substitui a página vazia depois da primeira task), a página que escolhe o estado envolve as páginas num `WorkspaceProvider`, e todo `WorkspaceLayout` dentro dele usa esse store. O aviso postado num estado (`useWorkspace(seletor)`) aparece no próximo.
- **`src/hooks/`** guarda o hook que não conhece capacidade (`use-hydrated`), mesmo com um consumidor só; um hook que lê dados ou regras de uma capacidade fica na feature dela.
- **`src/config/` é só valor estático:** `constants.ts` os valores fixos, `vocabulary.ts` as palavras, e outra configuração ganha um arquivo nomeado pelo que configura. Nenhuma tela escreve uma palavra ou um caminho no próprio código. O ambiente não entra aqui.
- **`src/components/`** guarda componentes sem capacidade usados por duas ou mais features, e nunca importa `src/features/**` (B15).

### 7.3 A feature de cliente: a anatomia de auth

`features/auth/` é a referência de como uma capacidade se organiza dentro de um app cliente. Cada subpasta nasce com o primeiro arquivo dela; nenhuma é criada vazia. Users e tasks seguem a mesma forma.

```
apps/admin/src/features/auth/                apps/web/src/features/auth/
├── components/   sign-out-alert             ├── components/   auth-media, check-email, session-check
│                                            ├── hooks/        use-reset-link
├── functions/    auth.functions,            ├── lib/          auth-client, auth-field-errors,
│                 auth.server                │                 admin-home, password-reset-links
├── hooks/        use-sign-out               ├── pages/        sign-in-page, sign-up-page,
├── lib/          require-session,           │                 forgot-password-page, reset-password-page
│                 return-to, leave-for-home  └── index.ts
├── pages/        session-error-page
├── route/        session-guard
├── vocabulary.ts
└── index.ts
```

| Parte | O que guarda | Em auth |
| --- | --- | --- |
| `pages/` | uma página por estado, cada uma envolvendo um layout; não lê o router nem o cache | admin: `SessionErrorPage`; web: as quatro páginas de auth, que renderizam os blocos de `@tc96/ui/blocks/auth/*` |
| `route/` (admin) | o resto do que o arquivo de rota encaixa: a página de rota (`*-route-page.tsx`), que lê o router e o cache, o `search.ts` e a guarda (`*-guard.ts`), o `beforeLoad` que lê o servidor e passa a resposta à decisão pura de `lib/` | `authedGuard`, `homeGuard` |
| `components/` | as peças de tela que só esta capacidade usa | `SignOutAlert`, o aviso de que sair falhou; `CheckEmail`, `SessionCheck` |
| `hooks/` | o estado de uma ação que passa de um componente (seção 7.4) | `useSignOut`; `useResetLink` |
| `lib/` | funções de apoio sem React: guardas, cookies, o client da família, o mapa de erros; no admin, também as opções de query e de mutation da capacidade (`<capacidade>-queries.ts`, `<capacidade>-mutations.ts`) | `requireSession` e `leaveForHome` (as decisões das guardas), o cookie de retorno; `auth-client.ts` (o `createAuthClient` de `@tc96/auth-hooks`), `auth-field-errors.ts`; `tasks-queries.ts`, `tasks-mutations.ts` |
| `functions/` (admin) | o código cujo ambiente importa, um sufixo por ambiente: `<capacidade>.functions.ts` (as server functions), `<capacidade>.server.ts` (as chamadas a `apps/api` e o que lê o pedido ou põe um header da resposta) e `<capacidade>.client.ts` (o que só roda no navegador). Os três casos de uso estão na seção 7.4, em "A pasta `functions/`" | `auth.functions.ts`: `getSessionFn`, `takeReturnToFn`, `signOutFn`; `auth.server.ts`: `readSession` (`GET /me`), `signOutOnApi`, e `sessionOfRequest`, `signOutOfRequest` e `takeReturnTo`, que põem os headers da resposta |
| `vocabulary.ts` (admin) | as palavras da capacidade, exportadas como `<capacidade>Vocabulary` (`authVocabulary`, `tasksVocabulary`), ao lado do `index.ts` e fora dele | a web guarda todas as palavras em `src/config/vocabulary.ts`, por enquanto |
| `index.ts` | a porta da feature: o que as rotas e as outras features usam, com `export *` | as páginas, a guarda e as server functions que as rotas chamam |

A lógica de auth não mora no app: a validação vem de `@tc96/auth-schemas/validators`, as mensagens e as chamadas ao Better Auth de `@tc96/auth-actions`, o estado React de `@tc96/auth-hooks`, e a UI chega do `@tc96/ui` por injeção do app. A feature só liga as peças da família às telas e às rotas.

### 7.4 admin

`apps/admin`, TanStack Start:

```
apps/admin/src/
├── routes/                    as rotas do TanStack Router, na forma de pasta: o loader e a página que a rota monta
│   ├── __root.tsx             o documento
│   └── _authed/
│       ├── route.tsx          a rota privada: beforeLoad é o authedGuard de auth (lê a sessão e chama requireSession); monta o AdminShell
│       ├── index.tsx          a home, só redirect: beforeLoad é o homeGuard (a página guardada no cookie de retorno, ou /tasks)
│       ├── users/             index.tsx (a lista), $id.tsx (um); a área de configurações
│       ├── tasks/             index.tsx, $id.tsx
│       └── documents/         index.tsx
├── layouts/
│   ├── admin-shell.tsx        a moldura entre as telas: o AppShellFloatingSidebar do @tc96/ui; não conhece capacidade
│   └── workspace-layout.tsx   o WorkspaceLayout do @tc96/ui com as palavras do admin, sem cabeçalho próprio
├── features/<capacidade>/     auth, users, tasks, documents: a anatomia da seção 7.3
├── features/core/             o que toda feature divide, pelo index.ts: o client da api, o leitor do 403, NoPermission
├── router.tsx                 o router e o QueryClient dele (um por router, staleTime de 30 s)
├── config/
│   ├── constants.ts           FIRST_PAGE, a busca com que uma lista abre
│   ├── navigation.ts          as seções da sidebar e as de configurações, na ordem em que aparecem
│   └── vocabulary.ts          só as palavras que layouts e features dividem: o shell, a navegação, o acesso negado
└── server/
    ├── env.ts                 serverEnv(): a única leitura do ambiente, só dentro de handlers do servidor
    └── upstream.ts            o fetch para a api com o timeout (UPSTREAM_TIMEOUT_MS), usado por toda feature
```

- **Rotas privadas em `routes/_authed/`,** na forma de pasta (`<capacidade>/index.tsx` para a lista, `<capacidade>/$id.tsx` para um, o layout de uma pasta no `route.tsx` dela), nunca um nome com ponto (`tasks.index.tsx`). Uma página pública fica fora de `_authed/`. O `test/routes.test.ts` falha para uma rota de página fora de `_authed/` e para um arquivo na forma plana.
- **Shell e página.** O `_authed/route.tsx` monta o `AdminShell`, que fica enquanto a pessoa navega: o `AppShellFloatingSidebar` de `@tc96/ui/blocks/shell` com as seções de `NAVIGATION` (`config/navigation.ts`) e o menu da conta (o nome, "Configurações" e "Sair", com o `SignOutAlert` no cabeçalho quando sair falha), e a `SessionErrorPage` como `errorComponent`. Numa página sob uma seção de `SETTINGS_NAVIGATION` (`/users`, "Membros") a sidebar vira a navegação de configurações, com o botão de voltar para `SETTINGS_BACK`. Cada rota filha só carrega os dados e monta a página da feature, que envolve o `WorkspaceLayout`.
- **O client da api** (Eden, tipado por `type App`) é server-only, porque o endereço da api nunca vai ao navegador. Ele mora em `features/core/api/api-client.ts`, com o leitor do 403 (`forbidden.ts`) e o conteúdo de acesso negado (`components/no-permission.tsx`), e cada feature os importa pelo `index.ts` de core.
- **O fluxo de dados: UI → Hook → Api.** A tela (página de rota, página de um estado, componente) lê e escreve por um hook do TanStack Query, que chama a server function (`functions/<capacidade>.functions.ts`), a única porta do navegador para o servidor do admin, que chama `functions/<capacidade>.server.ts`, o único lugar que fala com `apps/api`, pelo client de `features/core/`. Tasks e users seguem esse fluxo. Auth não passa pelo cache: o `beforeLoad` da rota privada lê a sessão a cada navegação, pelo `getSessionFn`.

  ```
  URL ─► arquivo de rota   validateSearch · loader: await context.queryClient.query(tasksQueries.list(deps))
      ─► página de rota    useSearch() + useSuspenseQuery(tasksQueries.list(search)) → props simples
      ─► página do estado  escolhe: erro (403) · vazio · lista
      ─► componentes       desenham; quem salva chama useMutation(tasksMutations.…)
  lib/tasks-queries.ts · lib/tasks-mutations.ts ─► functions/tasks.functions.ts (createServerFn + .validator)
                                               ─► functions/tasks.server.ts (Eden) ─► apps/api
  ```

  | Peça | Faz | Nunca |
  | --- | --- | --- |
  | Arquivo de rota | o contrato da URL (`validateSearch`, `loaderDeps`), a guarda da feature no `beforeLoad`, o loader que preenche o cache, `errorComponent` e `component` | guarda estado, decide, escreve palavra, devolve os dados |
  | Página de rota (`route/*-route-page.tsx`) | lê o router e o cache, com as mesmas opções do loader, e passa props simples | escolhe o estado ou desenha |
  | Página de um estado | escolhe o estado pelas props e desenha na moldura | lê o router ou o cache |
  | Componente | desenha; o controle que salva chama `useMutation` com as opções da feature | lê o router, chama um `.server.ts`, escreve uma chave ou um `mutationFn` |

- **O TanStack Query.** O `QueryClient` nasce dentro de `getRouter` (um por pedido no SSR) com `staleTime` de 30 s, e o `setupRouterSsrQueryIntegration` o entrega ao navegador já preenchido. As leituras da capacidade ficam em `lib/<capacidade>-queries.ts` (uma chave e uma server function cada, todas sob `<capacidade>Queries.all`), as escritas em `lib/<capacidade>-mutations.ts`: o `onSuccess` de cada uma invalida `<capacidade>Queries.all` quando a mudança foi salva, e nada numa recusa (403, não encontrado). Toda escrita invalida, então os 30 s nunca atrasam o que a própria pessoa mudou.
- **Os hooks.** Um hook da feature (`hooks/`) só existe quando o estado de uma ação passa de um componente (`useSignOut`). Uma leitura é `useSuspenseQuery` com as opções da feature, uma escrita é `useMutation` com as opções da feature, sem um hook que só embrulhe uma query.
- **O ambiente** (`API_URL`, `WEB_URL`, `ADMIN_URL`, `RETURN_TO_COOKIE_NAME`) é lido só por `serverEnv()`, um `createServerOnlyFn`, dentro de handlers do servidor, então nunca chega ao bundle do navegador.

#### A pasta `functions/`: os três casos de uso

O TanStack Start compila o admin duas vezes, uma para o servidor e uma para o navegador. Em `features/<capacidade>/functions/`, o sufixo do arquivo diz em qual build o código entra, e os arquivos de uma capacidade têm o mesmo nome base (`tasks.functions.ts`, `tasks.server.ts`).

| Caso de uso | Arquivo | Quando usar | No servidor | No navegador | Quem importa | No admin |
| --- | --- | --- | --- | --- | --- | --- |
| A tela pede algo ao servidor do admin | `<capacidade>.functions.ts` | toda leitura e toda escrita da tela: é a única porta do navegador para o servidor do admin | o handler inteiro: valida a entrada (`.validator`, com o schema do contrato) e chama o `.server.ts` | só a chamada RPC ao endpoint da server function: o compilador tira o handler e os imports que só ele usa | qualquer arquivo da feature: `lib/<capacidade>-queries.ts`, `lib/<capacidade>-mutations.ts`, um hook | `listTasksFn`, `listUsersFn`, `getSessionFn`, `signOutFn` |
| O servidor do admin fala com `apps/api`, lê o pedido ou um segredo, ou põe um header da resposta | `<capacidade>.server.ts` | uma chamada Eden pelo `createApiClient()` de `features/core`, com a leitura do 403 (`forbiddenFrom`) e do 404; o que usa `@tanstack/react-start/server` (`getRequest`, `setResponseHeader`) | tudo | nada: o build do navegador falha se um arquivo dele o importa | só o `.functions.ts` da capacidade, outro `.server.ts` e os testes | `listTasks`, `updateUser`, `readSession`, `sessionOfRequest` (o cookie de retorno e o `no-store`) |
| Código que só existe no navegador | `<capacidade>.client.ts` | `window`, `localStorage` ou outra API do navegador, como o rascunho de um formulário | nada: o build do servidor falha se um arquivo o importa direto | tudo | só um arquivo que o lê dentro de `createClientOnlyFn`, que lança se rodar no servidor | não existe: nasce com o primeiro uso |

- **Quem garante:** a proteção de import do Start, ligada por padrão, recusa `**/*.server.*` no build do navegador e `**/*.client.*` no build do servidor. `.functions.ts` é só uma convenção de nome: quem tira o handler do navegador é o compilador do `createServerFn` ([Import Protection](https://tanstack.com/start/latest/docs/framework/react/guide/import-protection), [Server Functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions)).
- **Provado no build** (2026-12-07, `@tanstack/react-start` 1.169.4): um componente que importa `tasks.server.ts` faz o `bun run build` falhar com `Import denied in client environment · Denied by file pattern: **/*.server.*`; um `.client.ts` importado direto falha com `Import denied in server environment · Denied by file pattern: **/*.client.*`; o mesmo arquivo lido dentro de `createClientOnlyFn` passa. Nenhum arquivo do navegador em `.output/public` contém `API_URL`.
- **Regras:** um `createServerFn` só em `.functions.ts`, e o handler dele só valida e chama o `.server.ts`; uma chamada a `apps/api` só em `.server.ts`; nem `.server.ts` nem `.client.ts` entram no `index.ts` da feature. Um arquivo que cresce se divide por ação, mantendo o par (`create-task.functions.ts` e `create-task.server.ts`). O client da api (`features/core/api/api-client.ts`) não tem sufixo: só um `.server.ts` o alcança.

### 7.5 web

`apps/web`, Astro com ilhas React: o site público, as páginas de auth e as telas de tasks. É um site estático: o build renderiza cada página, e os dados chegam no navegador.

```
apps/web/src/
├── pages/                     as rotas do Astro: uma URL, um layout de documento e a página da feature (uma ilha); sem lógica
├── layouts/
│   ├── auth-layout.astro      o documento das telas de auth (no-referrer)
│   ├── app-layout.astro       o documento das telas com sessão
│   └── workspace-layout.tsx   o WorkspaceLayout do @tc96/ui com a marca e as palavras da web
├── features/<capacidade>/     auth, tasks, form-example: a anatomia da seção 7.3, sem server/, api/ nem functions/
├── hooks/                     use-hydrated
├── config/
│   ├── constants.ts           valores fixos: tamanho de página, rotas
│   └── vocabulary.ts          as palavras do produto, por capacidade e por layout
├── components/                componentes sem capacidade, usados por duas ou mais features
└── env.ts                     a única leitura do ambiente (import.meta.env.PUBLIC_*)
```

- A rota do Astro (`src/pages/tasks/index.astro`) monta o documento (`app-layout.astro`) e a página da feature (`TasksPage`, com `client:load`).
- **A api pelo navegador.** O client Eden de tasks (`features/tasks/lib/api-client.ts`) manda o cookie da sessão (`credentials: 'include'`), e a api aceita a origem da web. Sem sessão, a página de erro leva para o login. Como o site é estático, a task única lê o id da query (`/tasks/detail?id=7`) depois da hidratação.
- As páginas de auth renderizam os blocos de auth do `@tc96/ui` e chamam `@tc96/auth-actions` direto. Depois do login, a web vai sempre para a home do admin, que lê do próprio cookie a página que tinha sido pedida.
- `form-example` é a referência de um formulário que não é de auth (o `AGENTS.md`, "Auth", diz como ele é escrito).

---

## 8. Fronteiras

Uma fronteira é onde uma unidade para. Cada uma tem um jeito legal de ser cruzada:

| Fronteira | Entre | Cruzada por | Nunca por |
| --- | --- | --- | --- |
| **Capacidade** | duas famílias (`users`, `tasks`, `auth`) | a composição no app: o api passa a um caso de uso o que o outro domínio produz, por injeção, ou uma porta que um declara e o app preenche com o caso de uso do outro | um import de uma família na outra; a tabela ou o store da outra |
| **Camada** | domínio, infra, apps | a direção da seção 2 | domínio importando infra; um pacote importando um app |
| **App** | api, admin, web | `import type { App }` | qualquer import de runtime |
| **Processo** | servidor e navegador | tipos, contratos isomórficos, HTTP | infra, segredos, o client server-only da api; os `tc96.forbidden` de cada app (B11) |
| **Porta de entrada da unidade** | dentro e fora de um workspace ou feature | o `exports` do pacote; o `index.ts` da feature | um caminho fundo; um import relativo que sai do workspace |

Uma aresta entre irmãos (uma feature do admin usando outra) passa pelo `index.ts` e é contada: com o terceiro consumidor, a peça compartilhada sai para um lugar comum (`features/core/` no admin) e as arestas diretas caem. O `test/**` de um app pode importar o módulo privado de uma feature.

---

## 9. O caminho de um pedido

Listar os usuários da organização no admin:

```
 navegador ─► apps/admin  routes/_authed/users/index.tsx    validateSearch: listUsersQuery (contrato)
                          │ _authed/route.tsx: beforeLoad → getSessionFn → GET /me do api   sem sessão → /sign-in da web
                          │ loader → server function (valida de novo com o contrato)
                          │ client Eden server-only, com o cookie do visitante e o timeout do upstream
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

Para uma capacidade de tenant, o store de `tasks` abre `withOrganization` antes do select, e a RLS confere a organização no banco. Em tasks, o loader do admin não passa a resposta à página: ele a põe no cache do TanStack Query (`tasksQueries.list`), e a página de rota a lê dali (seção 7.4).

---

## 10. Uma funcionalidade de ponta a ponta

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
| Tela do admin | `apps/admin/src/features/tasks/` (`lib/tasks-queries.ts`, `lib/tasks-mutations.ts`, `route/`, `pages/`), `src/routes/_authed/tasks/` | lista, criar, concluir, pelo cache do TanStack Query |
| Telas da web | `apps/web/src/features/tasks/pages/`, `src/pages/tasks/` | `tasks-page`, `task-single-page`, `tasks-empty-page`, `task-error-page`, no `WorkspaceLayout` |

Ela tocou uma outra família num ponto: a matriz de permissões de auth, que é onde os recursos e os papéis moram. Nenhum pacote de `tasks` importa auth: o módulo da api declara a permissão, e o macro de auth resolve a organização.

---

## 11. Uma capacidade nova

O passo a passo de decisão é o da `/tc96:arch-monorepo` (nomear a capacidade, criar a vertical inteira de uma vez); aqui, como ele cai neste repositório:

1. **Decidir que é uma capacidade.** É um substantivo do negócio, com dados que nenhuma outra grava, regras próprias, e sobrevive a um redesenho das telas. Se não passar nisso, é uma funcionalidade de uma capacidade que já existe. Capacidade nova é decisão do dono.
2. **Especificar** a primeira funcionalidade em `.specs/features/<ID>/` (`spec.md` e `tasks.md`).
3. **Domínio** em `packages/core/<capacidade>`, família com o nome da pasta: contrato, porta, regras se houver, casos de uso e testes sobre uma porta em memória (seção 5).
4. **Tabela e store** em `@tc96/database`, com os testes do store pelos casos de uso reais e a capacidade no teste de contrato contra tabela (seção 6).
5. **Api:** o módulo com `index.ts` e `model.ts`, e o store montado no `app.ts`. **Admin e web:** a feature com a mesma chave, na anatomia da seção 7.3.
6. Criar o workspace como o `AGENTS.md` manda ("Packages and dependencies": manifesto `tc96`, dependências declaradas, `bun install`, `bun run lint:generate`) e fechar com `bun run check`.

---

## 12. Como a arquitetura é verificada

Uma fronteira que ninguém verifica é uma convenção, e convenção falha com o tempo. O `bun run check` é o portão local, e o CI (`.github/workflows/ci.yml`) roda em todo pull request os jobs que o plano da mudança escolhe ([`CI.md`](CI.md)). Onde cada teste mora e o que ele prova está em [`TESTING.md`](TESTING.md); o resumo:

| O que é provado | Por quem |
| --- | --- |
| A direção entre kinds, as famílias isoladas, os imports declarados, o grafo sem ciclo (devDependencies incluídas), a plataforma de cada entrada, o que cada app proíbe, a porta de entrada das features, o catálogo da raiz | `packages/tooling/boundaries`, sobre o repositório real e sobre fixtures que provam cada recusa |
| O contrato à mão bate com a tabela, e uma coluna nova não passa sem decisão | `packages/infra/database/test/contracts.test.ts` |
| O que sai é a lista decidida | `test/public-fields.test.ts` de cada domínio, e os testes dos stores |
| As regras de negócio, sem banco | `test/rules.test.ts` e `test/use-cases.test.ts` de cada domínio |
| O SQL com as regras reais, os locks em ordem estável e a RLS como o role da aplicação | `packages/infra/database/test/stores/` |
| Toda tabela de negócio é de tenant e isolada | `packages/infra/database/test/tenancy.test.ts` |
| Toda rota exige sessão, salvo a lista pública | `apps/api/test/route-inventory.test.ts` |
| O comportamento de cada rota, por papel e por organização | `apps/api/test/*.test.ts`, pelo Eden, em processo |
| Toda página privada do admin fica em `_authed/`, na forma de pasta | `apps/admin/test/routes.test.ts` |
| A lista pública de cada entrada de `contract`, `sdk` e `client` | `test/entries.test.ts` de cada pacote (`checkEntries`) |

---

## 13. Decisões

| ADR | Decide | Status |
| --- | --- | --- |
| [0003](../.specs/adr/0003-auth-package-family-forms-are-core.md) | a família de auth, com os formulários como parte dela | aceita |
| [0004](../.specs/adr/0004-native-bun-toolchain-rules-as-tests.md) | as regras de fronteira como testes, no toolchain do Bun | aceita |
| [0006](../.specs/adr/0006-monorepo-kinds-manifest-and-tooling.md) | o manifesto `tc96` (família, kind, plataforma) e o tooling | aceita, refinada pelas 0007 e 0011 |
| [0007](../.specs/adr/0007-tc96-mono-as-kickoff-template.md) | o tc96-mono como template de partida | aceita |
| [0008](../.specs/adr/0008-bun-runtime-and-toolkit-in-the-template.md) | o Bun como runtime e toolkit | aceita |
| [0009](../.specs/adr/0009-react-rules-without-bun-lint.md) | as regras de React sem `bun lint` | aceita |
| [0010](../.specs/adr/0010-shared-dependencies-in-the-root-catalog.md) | as dependências compartilhadas no `catalog` da raiz | aceita |
| [0011](../.specs/adr/0011-domain-ports-infra-adapters.md) | o domínio declara portas; a infra as implementa | aceita |
| [0012](../.specs/adr/0012-browser-suite-in-apps.md) | a suíte de navegador em `apps/playwright` | aceita |

As ADRs 0001, 0002 e 0005 são do modelo anterior, de pacotes publicados, substituído pela 0007. A [`.specs/TEMPLATE.md`](../.specs/TEMPLATE.md) registra a taxonomia do template (seção 5).

---

## 14. Limites conhecidos

- **Tasks, uma `withOrganization` por chamada.** Um caso de uso de tasks com várias operações atômicas ainda não cabe na porta. Quando aparecer, a porta ganha um `transaction`, como a de users.
- **Todos os stores em `@tc96/database`.** Toda tabela já mora ali, então todo domínio aponta para o mesmo pacote. Um pacote de stores por domínio só vale quando houver uma responsabilidade nova que o justifique.
- **Recursos de trabalho em auth.** A escolha da organização ativa numa sessão nova prefere a organização onde o papel gerencia algo, e ignora `task` por uma lista em `@tc96/auth-config`. Se surgirem mais recursos de trabalho, a lista pode virar um campo da matriz de permissões.
- **O login da web volta para o admin.** A página de erro de tasks leva ao login sem sessão, mas o login só volta para o admin, então não volta sozinho para `/tasks` da web.
- **Fronteiras dentro de um app.** O teste de fronteira cerca as features de topo dos três apps, mas ainda não `src/hooks/`, `src/lib/`, `src/utils/`, `src/layouts/` e `src/config/`, nem features aninhadas. Que um layout não conheça capacidade é, por enquanto, revisão.
- **Os nomes das skills.** As skills de arquitetura usam outros nomes de arquivo (seção 1.1). O repositório não foi renomeado para eles; um rename é decisão do dono, com uma entrada no `CHANGELOG.md`.
