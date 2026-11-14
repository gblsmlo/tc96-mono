---
source: .specs/features/TPL-01-template/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13
status: Draft
---

# TPL-01 · Tarefas: tc96-mono como template de partida (ondas 1 a 5)

Ordem de construção das ondas 1 a 5 da seção 7 de `.specs/TEMPLATE.md`, para a TPL-01 (`spec.md`, 13 critérios de aceite). As cinco fases seguem a ordem que o pedido fixou e são estritamente sequenciais: nenhuma tarefa de uma fase começa antes do fechamento da anterior. As decisões do planejador (repositório template, kind `ui` para `@tc96/ui` e `@tc96/utils`, cabeçalhos de histórico em `ROADMAP.md` e `CORE-ARCHITECTURE.md`) estão tratadas como decididas. Toda dependência entre tarefas é `(proposed)`, salvo quando a entrada a declara. Pré-condição: a onda 0 aceita pelo dono (ADR-0007 e ADR-0008, fora desta lista). Cada fase termina com `bun run check` verde, revisão por `backend-review` e commit.

### Fase 1 · Onda 1 · Absorção dos seis pacotes de auth

- [x] T1 [AC-2] Absorver `@tc96/auth-schemas` como fonte, com `./validators` e `./tables` (esta sai na fase 2), com os testes de origem menos `pack.test.ts`, e incluir `packages/auth/*` em `workspaces` da raiz — `packages/auth/schemas`, `package.json` (raiz)
  - Depends on: none
  - Done when: `bun install` lista `@tc96/auth-schemas` como workspace; o pacote não tem `build`, `files` nem `dist/`; `./validators` importa só `zod`.

- [x] T2 [P] [AC-2] Absorver `@tc96/auth-config` e `@tc96/auth-api` como fonte, com `.` de servidor e os testes de origem menos `pack.test.ts` — `packages/auth/config`, `packages/auth/api`
  - Depends on: T1 (proposed)
  - (decisão 1 abaixo)
  - Done when: `config` e `api` existem como fonte, com `exports` em `./src/**`, e `bun install` os lista.

- [x] T3 [P] [AC-2] Absorver `@tc96/auth-actions` como fonte, com `.` de navegador e `./server`, com os testes de origem menos `pack.test.ts` — `packages/auth/actions`
  - Depends on: T1 (proposed)
  - Done when: `.` exporta os dez valores e `./server` os três da spec, e `exports` aponta só para `./src/**`.

- [x] T4 [AC-2, AC-3] Absorver `@tc96/auth-hooks` sem `@tc96/auth-schemas` em nenhum campo de dependência, porque `hooks` não o importa (T48) — `packages/auth/hooks`
  - Depends on: T3 (proposed)
  - (decisão 2 abaixo)
  - Done when: `packages/auth/hooks/package.json` não tem `@tc96/auth-schemas` em nenhum campo, e nenhum `src/**` de `hooks` o importa.

- [x] T5 [AC-2] Absorver `@tc96/auth-forms` como fonte, com `.` de navegador, dependente de `hooks`, `actions` e `schemas` — `packages/auth/forms`
  - Depends on: T4 (proposed)
  - Done when: `forms` tem `exports` em `./src/**` e declara `@tc96/auth-hooks`, `@tc96/auth-actions` e `@tc96/auth-schemas` como dependências de workspace.

- [x] T6 [AC-4] Mover `authClientEnv` de `@tc96/auth-config` para a entrada isomórfica `./env` de `@tc96/auth-schemas` (T49), e atualizar a lista de `entries` — `packages/auth/config/src` (o arquivo de `authClientEnv`), `packages/auth/schemas` (`src/env/`, `exports`)
  - Depends on: T1, T2 (proposed)
  - Done when: `@tc96/auth-schemas/env` exporta `authClientEnv` com a forma de origem; `auth-config` não o exporta; nenhum client declara `@tc96/auth-config`.

- [x] T7 [AC-1, AC-2] Trocar na api os imports de `@tc96/core-server` por `@tc96/auth-config` e `@tc96/auth-api`, direto, nos imports de `apps/api/src` e `apps/api/test` (cinco), e tirar a dependência `file:` da fachada — `apps/api/src`, `apps/api/test`, `apps/api/package.json`
  - Depends on: T2 (proposed)
  - Done when: nenhum `@tc96/core-server` resta em `apps/api`; o tipo `Auth` vem do pacote que o define (`config` ou `api`); a api importa `@tc96/auth-config` e `@tc96/auth-api` diretamente.

- [x] T8 [AC-1, AC-2, AC-4] Trocar na web `@tc96/core-auth-{actions,hooks,forms}` por `@tc96/auth-{actions,hooks,forms}` com `workspace:*`, e o `authClientEnv` por `@tc96/auth-schemas/env`; tirar as dependências `file:` — `apps/web/package.json`, arquivos de `apps/web/src` que importam o pacote de auth
  - Depends on: T3, T4, T5, T6 (proposed)
  - Done when: `apps/web` não tem `file:` nem `@tc96/core-auth-*`, e não declara `@tc96/auth-config`.

- [x] T9 [P] [AC-1] Trocar a dependência `file:` de `@tc96/database` por `workspace:*` de `@tc96/auth-schemas`, e o import de `auth.ts` por `@tc96/auth-schemas/tables`, que existe até a fase 2 — `packages/infra/database/package.json`, `packages/infra/database/src/schemas/auth.ts`
  - Depends on: T1 (proposed)
  - Done when: `bun install` resolve `@tc96/database` sem `file:`, e `auth.ts` continua exportando as seis tabelas e `users`.

- [x] T10 [AC-1] Retirar `vendor/tc96-core/`, as seis entradas `@tc96/core-auth-*` de `overrides` da raiz, e os trechos de `AGENTS.md` sobre tarball, `overrides` e fachada (linhas 17-18 e 44); o resto de `AGENTS.md` fica para a fase 5 — `vendor/tc96-core/`, `package.json` (raiz), `AGENTS.md`
  - Depends on: T7, T8, T9 (proposed)
  - Done when: `vendor/` não existe, e `overrides` da raiz não cita `@tc96/core-auth-*`.

- [x] T11 [AC-1] Regenerar `bun.lock` para os workspaces novos e provar que `bun install --frozen-lockfile` fecha — `bun.lock`
  - Depends on: T10 (proposed)
  - Done when: `bun install --frozen-lockfile` termina com código zero.

- [x] T12 [AC-1] Varrer e tirar as referências a `@tc96/core-auth-*`, `@tc96/core-server` e `vendor/tc96-core` fora de `.specs/**` nos Dockerfiles, no `docker-compose.yml` e nos workflows — `Dockerfile`s, `docker-compose.yml`, `.github/workflows/`
  - Depends on: T11 (proposed)
  - (o implementador varre Dockerfiles, `docker-compose.yml` e workflows)
  - Done when: a varredura não acha nenhuma das três referências fora de `.specs/**`.

- [x] T13 [—] Fechar a fase 1: `bun run check` verde, revisão por `backend-review`, commit — toda a fase 1
  - Depends on: T12 (proposed)
  - Done when: `bun run check` termina com código zero, a revisão aprova e o commit está feito.

### Fase 2 · Onda 2 · Tabelas de auth em `@tc96/database`

- [x] T14 [AC-5] Declarar as seis tabelas de auth como `pgTable` concretas em `src/schemas/auth.ts`, sem `authSchema`, com os nomes exportados de hoje, `id` por identity, `createdAt` e `timestamps` como na origem, e os índices e nomes de FK da origem — `packages/infra/database/src/schemas/auth.ts`
  - Depends on: T13 (proposed)
  - (o implementador copia as colunas de `tc96-core:packages/auth/schemas/src/tables/`)
  - Done when: `bun run db:generate` responde `No schema changes`, `drizzle/` não muda, e `test/drift.test.ts` passa.

- [x] T15 [AC-5] Tirar `@tc96/auth-schemas` de `@tc96/database` e a entrada `./tables` de `@tc96/auth-schemas`, que fica só com `./validators` e `./env` — `packages/infra/database/package.json`, `packages/auth/schemas/package.json`, `packages/auth/schemas/src/tables`
  - Depends on: T14 (proposed)
  - Done when: `@tc96/database` não depende de nenhum `auth-*`; `@tc96/database/schemas` exporta os mesmos sete nomes de antes; `db:seed` e `test/tenancy.test.ts` passam sem mudança.

- [x] T16 [AC-5] Tipar `AuthSchema` do `createAuth` com as sete tabelas de `@tc96/database/schemas`, por `import type`, sem a fábrica — `packages/auth/config/src`, `packages/auth/config/package.json`
  - Depends on: T15 (proposed)
  - Done when: `bun run typecheck` passa em `config` e `api`, e `config` não importa `@tc96/database` em runtime.

- [x] T17 [AC-5] Trocar o banco de teste de `config` e `api` pelo export `./testing` de `@tc96/database`, estendendo o helper se ele não aplicar as migrations de `drizzle/` — `packages/auth/config/test`, `packages/auth/api/test`, `packages/infra/database/src/testing.ts`
  - Depends on: T16 (proposed)
  - (o implementador lê `packages/infra/database/src/testing.ts`)
  - Done when: os testes de `config` e `api` passam sobre o banco migrado, sem referência a `@tc96/core-auth-testing`.

- [x] T18 [—] Fechar a fase 2: `bun run check` verde, `db:generate` com `No schema changes`, revisão por `backend-review`, commit — toda a fase 2
  - Depends on: T17 (proposed)
  - Done when: `bun run check` termina com código zero, `db:generate` responde `No schema changes`, a revisão aprova e o commit está feito.

### Fase 3 · Onda 3 · Toolkit Bun e fronteiras

- [x] T19 [AC-9] Criar `bunfig.toml` com `[fmt]` (aspas simples, sem ponto e vírgula, largura 120, ignorando `**/*.md`, `**/*.json`, `**/*.yml`, `**/drizzle/**` e `**/routeTree.gen.ts`) e a parte manual de `[lint]` (`ignorePatterns` copiados de `vite.config.ts` antes de ele sair, e `[lint.rules]`); trocar `format` e `format:check` por `bun fmt` e `bun fmt --check` — `bunfig.toml` (novo), `package.json` (raiz), `vite.config.ts` (lido antes de sair)
  - Depends on: T18 (proposed)
  - (o implementador copia as chaves de `tc96-core:bunfig.toml`)` e `[lint.rules]`, citados em `tc96-core:bunfig.toml:9-14` e `:24-31` e não lidos pelo redator? — decides: implementador, que os copia]
  - Done when: `bun fmt --check` passa no repositório inteiro.

- [x] T20 [AC-9] Tirar o Vite+ da raiz: `vite-plus` e o alias `vite` para `@voidzero-dev/vite-plus-core` no `catalog`, o `vite.config.ts`, `vite` e `vite-plus` de `devDependencies`, os `vp` dos scripts da raiz, e `vite-plus` e `vp` de `apps/admin` — `package.json` (raiz), `vite.config.ts`, `apps/admin/package.json`
  - Depends on: T19 (proposed)
  - Done when: nenhum arquivo versionado importa ou declara `vite-plus`, `vp` ou `@voidzero-dev/*`, e a raiz não tem `vite.config.*`.

- [x] T21 [AC-9] Pôr admin e web no `vite` original, sob o Bun: admin com `bun --bun vite dev --port 4000` e `bun --bun vite build`; web com `astro dev`, `astro build` e `astro preview` sob `bun --bun`; `catalog` da raiz só com `vite`, e `overrides.vite: catalog:` — `apps/admin/package.json`, `apps/web/package.json`, `package.json` (raiz)
  - Depends on: T20 (proposed)
  - (o implementador varre a configuração de admin e web)
  - Done when: `bun run build:admin` e `bun run build:web` constroem, e admin (porta 4000) e web (porta 3000) sobem em `dev` e respondem.

- [x] T22 [AC-6] Criar `@tc96/package-checks` (kit, privado, fonte TypeScript sem `dist/`) com o leitor do manifesto `tc96`, o scan de imports e o scan de plataforma; adicionar `packages/tooling/*` aos `workspaces` da raiz — `packages/tooling/package-checks`, `package.json` (raiz)
  - Depends on: T21 (proposed)
  - Done when: um teste do próprio pacote mostra que o leitor recusa um manifesto com `kind` fora dos nove valores.

- [x] T23 [P] [AC-8] Criar `@tc96/test-kit` (kit, privado, sem `dist/`) com as entradas `./pglite` (`createPgliteDb`), `./happy-dom` e `./testing-library`, com as versões fixadas da spec — `packages/tooling/test-kit`
  - Depends on: T21 (proposed)
  - Done when: um teste do próprio kit aplica migrations em PGlite e responde a uma consulta, e as três entradas resolvem para o fonte.

- [x] T24 [AC-8] Criar `checkEntries(spec)` em `@tc96/package-checks`, com as asserções da spec (imports relativos, `values` e `types`, leitura do fonte, `Bun.build` pelo alvo da plataforma com `publicApi` exata, B9 por entrada) e as recusas de fixture da origem — `packages/tooling/package-checks/src`
  - Depends on: T22 (proposed)
  - Done when: cada recusa de fixture falha como esperado, e a entrada construída exporta exatamente `publicApi`.

- [x] T25 [AC-6] Criar `@tc96/boundaries` (runner, privado) com a CLI `bun packages/tooling/boundaries/src/cli.ts`, que lê os manifestos, lista cada violação e sai com 1 se houver, e a checagem B1 — `packages/tooling/boundaries` (`package.json`, `src/cli.ts`)
  - Depends on: T22 (proposed)
  - Done when: fixtures de manifesto sem `kind`, sem `family` explícito, com `kind` fora dos nove valores, ou com entrada de `exports` sem `platform`, falham com `<caminho do package.json>: <o que falta> (<regra>)`.

- [x] T26 [AC-6] Declarar o campo `tc96` em todo workspace, com os nove kinds e as famílias da tabela da spec, e `ui` para `@tc96/ui` (`browser`) e `@tc96/utils` (`isomorphic`) (decisão 2), e fazer o B1 passar sobre os manifestos reais — `package.json` de `apps/*`, `packages/core/users`, `packages/infra/*`, `packages/auth/*`, `packages/config`, `packages/tooling/*`, `packages/ui`, `packages/utils`
  - Depends on: T25 (proposed)
  - Done when: o B1 passa sobre o repositório real, e `contract`, `sdk` e `client` têm `platform` com uma chave por entrada de `exports`.

- [x] T27 [AC-7] Checar a matriz (B2) com os nove kinds, incluindo as três regras que o `vite.config.ts` da raiz impunha (infra não importa domínio; infra não importa `sdk` nem `client`; nenhum pacote importa `app`), e B5 (sdk e client), B6 (família), B7 (kit e runner) e B8 (runner) — `packages/tooling/boundaries/src`
  - Depends on: T26 (proposed)
  - Done when: uma fixture por regra falha, e o repositório real passa.

- [x] T28 [AC-3, AC-7] Checar B3 (import declarado; `import type` aceita `devDependencies`), B4 (grafo acíclico) e B14 (dependência declarada em `packages/auth/*` que nenhum `src/**` usa) — `packages/tooling/boundaries/src`
  - Depends on: T27 (proposed)
  - Done when: fixture de `hooks` com `@tc96/auth-schemas` declarado e sem uso falha em B14, e fixture de ciclo falha em B4.

- [x] T29 [AC-7] Checar B9 (plataforma por entrada, pela tabela da spec) e B11 (`tc96.forbidden`, só em `src/**`) — `packages/tooling/boundaries/src`
  - Depends on: T27 (proposed)
  - Done when: fixtures de `node:*` em entrada `browser`, de `window` em entrada `server` e de `forms` importando `@tc96/ui/button` falham.

- [x] T30 [AC-7] Checar B12 (raiz sem Vite+, com o `vite` original permitido em `catalog` e `overrides`) e B13 (`bunfig.toml [lint]` igual ao gerado), e o `--write-lint`, que reescreve só a região entre `# BEGIN generated by @tc96/boundaries (--write-lint)` e `# END generated` e sai com 1 sem escrever se o manifesto for inválido — `packages/tooling/boundaries/src`, `bunfig.toml`
  - Depends on: T20, T26 (proposed)
  - Done when: `[lint]` editado à mão faz o teste falhar, e `--write-lint` mexe só na região gerada.

- [x] T31 [AC-7] Checar as regras sem número: todo `package.json` em `apps/` e `packages/` está em `workspaces`; dois arquivos de `test/` com o mesmo conteúdo falham; o `bunfig.toml` da raiz não tem `[test] preload`; e um workspace sem entrada `browser` não tem preload de DOM — `packages/tooling/boundaries/src`, `packages/tooling/boundaries/test`
  - Depends on: T26 (proposed)
  - Done when: uma fixture de cada regra falha, e o repositório real passa.

- [x] T32 [AC-2, AC-8] Trocar os seis `test/entries.test.ts` por uma chamada de `checkEntries` cada, com a lista pública fixa por entrada (`actions`: as dez de `.` e as três de `./server`; as dos outros cinco vêm da origem) — `packages/auth/{schemas,config,api,actions,hooks,forms}/test/entries.test.ts`
  - Depends on: T24, T4 (proposed)
  - Done when: cada `entries.test.ts` é uma chamada de `checkEntries`, e as listas de `publicApi` estão fixas.

- [x] T33 [AC-8] Pôr `document` em `hooks` e `forms` pelo preload do kit: `bunfig.toml` com `[test] preload` para `@tc96/test-kit` (o caminho relativo de `node_modules` é o plano B, se o nome do pacote não alcançar o preload no Bun 1.4.4), e `@tc96/test-kit` em `devDependencies` — `packages/auth/hooks/bunfig.toml`, `packages/auth/forms/bunfig.toml`, `packages/auth/{hooks,forms}/package.json`
  - Depends on: T23, T4 (proposed)
  - Done when: os testes de `hooks` e `forms` leem `document`, e os pacotes sem DOM seguem sem preload e sem `happy-dom`.

- [x] T34 [AC-9] Ajustar os scripts da raiz: `test` roda `bun test` fora de `packages/tooling/*`; `test:tooling` só nele, com o teste do boundaries sobre o repositório real; `check` roda `format:check`, `typecheck`, `test` e `test:tooling`; `lint` sai; `lint:generate` roda `bun packages/tooling/boundaries/src/cli.ts --write-lint` — `package.json` (raiz)
  - Depends on: T28, T29, T30, T31 (proposed)
  - Done when: `bun run check` roda os quatro passos e termina com código zero.

- [x] T35 [—] Fechar a fase 3: `bun run check` verde, `build:admin` e `build:web` construindo, revisão por `backend-review`, commit — toda a fase 3
  - Depends on: T32, T33, T34 (proposed)
  - Done when: `bun run check` termina com código zero, admin e web constroem e sobem, a revisão aprova e o commit está feito.

### Fase 4 · Onda 4 · Partida rápida

- [x] T36 [AC-10] Criar `@tc96/template` (runner, privado, `tc96` `{ family: null, kind: 'runner' }`) com a CLI `bun packages/tooling/template/src/cli.ts init <escopo>`, o script `template:init` na raiz, a validação do escopo (`^@[a-z0-9][a-z0-9._-]*$`) e a checagem de que `@tc96` ainda existe; sai com 1 sem escrever se o escopo for inválido ou o projeto já estiver inicializado — `packages/tooling/template`, `package.json` (raiz)
  - Depends on: T35 (proposed)
  - Done when: fixtures de escopo inválido e de projeto já inicializado saem com 1 e não alteram nenhum arquivo.

- [x] T37 [AC-10] Renomear `@tc96` para o escopo em todo arquivo de texto versionado fora da exceção (`.specs/adr/**`, `.specs/TEMPLATE.md`, `CHANGELOG.md`, o arquivo de versão e `bun.lock`): `name`, dependências, `tc96.forbidden`, imports, filtros `--filter`, Dockerfiles, compose, workflows, `AGENTS.md` e README; depois roda `bun install` sem `--frozen-lockfile` — `packages/tooling/template/src`, arquivos versionados do repositório
  - Depends on: T36 (proposed)
  - Done when: a varredura não acha `@tc96/` fora da exceção, e `bun install` fecha.

- [x] T38 [AC-10] Preparar os `.env` a partir dos quatro `.env.example` (api, admin, web e `packages/infra/database`), sem sobrescrever um `.env` existente, e gerar um `BETTER_AUTH_SECRET` aleatório, sem o imprimir, só quando o `.env.example` da api não trouxer um valor que sirva em desenvolvimento — `apps/api/.env.example`, `apps/admin/.env.example`, `apps/web/.env.example`, `packages/infra/database/.env.example`
  - Depends on: T37 (proposed)
  - (o implementador confere o `.env.example` da api)
  - Done when: um `.env` existente mantém o conteúdo, e o segredo não aparece na saída do comando.

- [x] T39 [AC-10] Subir o banco com `docker compose up -d db`, esperar que ele aceite conexão e rodar `bun run db:migrate`; se o Docker ou o banco falharem, sair com 1 depois da renomeação, listando os dois comandos que faltam — `packages/tooling/template/src`, `docker-compose.yml`
  - Depends on: T38 (proposed)
  - Done when: com o Docker indisponível, o comando sai com 1, e a mensagem lista `docker compose up -d db` e `bun run db:migrate`.

- [x] T40 [AC-11] Criar `CHANGELOG.md`, com a primeira entrada `0.1.0` (`## <semver> — <data>`, uma linha por mudança, `Ação no projeto:` quando couber), e `.tc96-template.json` com `source` `gblsmlo/tc96-mono` e `version` `0.1.0` — `CHANGELOG.md`, `.tc96-template.json`
  - Depends on: T36 (proposed)
  - (decisão 3 abaixo)
  - Done when: a versão do arquivo de versão é igual à da primeira entrada do CHANGELOG.

- [x] T41 [AC-11] Criar `template:check` (`bun packages/tooling/template/src/cli.ts check`): lê `version` e `source`, obtém o CHANGELOG mais novo com um leitor injetado, lista as entradas posteriores e sai com 0 (em dia), 1 (atrás) ou 2 (arquivo ou fonte ilegível); fica fora de `check` — `packages/tooling/template/src`, `package.json` (raiz)
  - Depends on: T40 (proposed)
  - Done when: fixtures com o leitor injetado cobrem os três códigos de saída.

- [x] T42 [AC-10] Provar a inicialização num clone limpo: com um escopo válido, o repositório fica sem `@tc96/` fora da exceção, com os quatro `.env`, o banco no ar e as migrations aplicadas; um `.env` existente fica intacto; `bun run check` termina verde depois do `bun install` — clone de prova
  - Depends on: T39, T41 (proposed)
  - Done when: o roteiro passa de ponta a ponta, e `bun run check` termina com código zero no projeto recém-inicializado.

- [x] T43 [—] Fechar a fase 4: `bun run check` verde, revisão por `backend-review`, commit — toda a fase 4
  - Depends on: T42 (proposed)
  - Done when: `bun run check` termina com código zero, a revisão aprova e o commit está feito.

### Fase 5 · Onda 5 · Documentos e teste de mesa

- [x] T44 [AC-13] Reescrever `AGENTS.md` em inglês: workspaces e pastas novas (`packages/auth/*`, `packages/tooling/*`), a tabela dos nove kinds e o manifesto `tc96`, a árvore "Kinds and where new code goes" com os nove kinds (derivada, proposed), os comandos novos (`bun fmt`, `bun run format:check`, `bun run check`, `bun run test:tooling`, `bun run lint:generate`, `template:init`, `template:check`), e nenhuma menção a `vp`, Vite+, `vendor/`, `overrides`, `@tc96/core-auth-*`, `@tc96/core-server` nem `bun run lint`; a regra de colunas de auth (`AGENTS.md:17`) passa a ser a da fase 2 — `AGENTS.md`
  - Depends on: T43 (proposed)
  - Done when: `AGENTS.md` não cita caminho nem comando que deixou de existir.

- [x] T45 [P] [AC-13] Escrever o `README.md` do tc96-mono em pt-BR, com o layout, a partida rápida e o check de drift — `README.md`
  - Depends on: T43 (proposed)
  - Done when: o README traz o layout, o comando de inicialização e o `template:check`.

- [x] T46 [P] [AC-13] Acrescentar uma linha de cabeçalho em `.specs/ROADMAP.md` e em `.specs/CORE-ARCHITECTURE.md`, apontando para `TEMPLATE.md` e para a ADR-0007 (decisão 3) — `.specs/ROADMAP.md`, `.specs/CORE-ARCHITECTURE.md`
  - Depends on: T43 (proposed)
  - Done when: os dois arquivos têm a linha de cabeçalho no topo.

- [x] T47 [P] [AC-13] Escrever o README de arquivo do tc96-core: diz que o repositório foi arquivado, por quê (seção 2 de `TEMPLATE.md`, em uma frase), e aponta para `gblsmlo/tc96-mono` — README do tc96-core (outro repositório)
  - Depends on: T43 (proposed)
  - (decisão 5 abaixo)
  - Done when: o README diz que o repositório foi arquivado, por quê, e aponta para o tc96-mono.

- [x] T48 [AC-13] Teste de mesa: um agent novo, só com o `AGENTS.md`, coloca um código de exemplo de cada um dos nove kinds no lugar certo — `AGENTS.md` (leitura do agent, sem arquivo de saída)
  - Depends on: T44 (proposed)
  - Done when: o teste acerta os nove kinds, e cada erro vira correção do `AGENTS.md`.

- [x] T49 [AC-12] Medir a partida rápida: a partir do `git clone` do template, com Docker e Bun, seguindo só o README, chegar a um cadastro e a um login por e-mail na web local em menos de uma hora — `README.md`, web local
  - Depends on: T45, T42 (proposed)
  - Medição: decisão 4 abaixo (agent novo, do `git clone` ao primeiro login por e-mail).
  - Done when: a medida registrada, do clone ao primeiro login, é menor que uma hora.

- [x] T50 [—] Fechar a fase 5: `bun run check` verde, revisão por `backend-review`, commit, com o teste de mesa (T48) e a medida (T49) registrados — toda a fase 5
  - Depends on: T46, T47, T48, T49 (proposed)
  - Done when: `bun run check` termina com código zero, a revisão aprova e o commit está feito.

### Order

- Fase 1: T1 primeiro; T2, T3 e T9 `[P]` depois de T1; T4 depois de T3; T5 depois de T4; T6 depois de T1 e T2; T7 depois de T2; T8 depois de T3 a T6; T10 depois de T7, T8 e T9; T11, T12 e T13 em sequência. (proposed)
- Fase 2: T14, T15, T16, T17 e T18 em sequência. (proposed)
- Fase 3: T19, T20, T21 e T22 em sequência; T23 `[P]` depois de T21, junto de T22; T24 e T25 depois de T22; T26 depois de T25; T27 depois de T26; T28 e T29 depois de T27; T30 depois de T20 e T26; T31 depois de T26; T32 depois de T24; T33 depois de T23; T34 depois de T28 a T31; T35 depois de T32 a T34. (proposed)
- Fase 4: T36 depois de T35; T37 depois de T36; T38 depois de T37; T39 depois de T38; T40 depois de T36; T41 depois de T40; T42 depois de T39 e T41; T43 depois de T42. (proposed)
- Fase 5: T44 depois de T43; T45, T46 e T47 `[P]` depois de T43; T48 depois de T44; T49 depois de T45 e T42; T50 depois de T46 a T49. (proposed)

### Coverage

| Criterion | Tasks |
| --- | --- |
| AC-1 | T7, T8, T10, T11, T12, T13 |
| AC-2 | T1, T2, T3, T4, T5, T7, T8, T32 |
| AC-3 | T4, T28 |
| AC-4 | T6, T8 |
| AC-5 | T14, T15, T16, T17 |
| AC-6 | T22, T25, T26 |
| AC-7 | T27, T28, T29, T30, T31 |
| AC-8 | T23, T24, T32, T33 |
| AC-9 | T19, T20, T21, T34 |
| AC-10 | T36, T37, T38, T39, T42 |
| AC-11 | T40, T41 |
| AC-12 | T49 |
| AC-13 | T44, T45, T46, T47, T48 |

### Open questions

- (o implementador copia as chaves de `tc96-core:bunfig.toml`)` e `[lint.rules]`, citados em `tc96-core:bunfig.toml:9-14` e `:24-31` e não lidos pelo redator? — decides: implementador, que os copia]
Fora desta lista, por decisão já tomada e por ato do dono: ligar a opção "Template repository" no GitHub depois da fase 5 (decisão 1); arquivar o tc96-core; aceitar a ADR-0007 e a ADR-0008 (onda 0).

### Decisões do planejador sobre as lacunas (2026-11-14, Proposta)

1. **Fixture de `config` e `api` na fase 1:** `packages/auth/testing` entra na fase 1 como kit privado, com o nome `@tc96/auth-testing`, para os testes absorvidos rodarem sem mudança. Ele sai na fase 2, quando esses testes passam a usar o banco de teste do `@tc96/database`, que já terá as tabelas concretas.
2. **DOM e entries na fase 1:** `@tc96/test-kit` (com os preloads de happy-dom e Testing Library) e `@tc96/package-checks` (só `checkEntries` e o leitor de manifesto, sem `checkPackedTarball`) entram em `packages/tooling/*` já na fase 1, junto com os manifestos `tc96` dos seis pacotes de auth e dos kits. A fase 3 traz o `@tc96/boundaries`, os manifestos dos demais workspaces e a troca de toolkit.
3. **Origem da cópia:** o tc96-core no branch `feat/core-architecture`, commit `bed02db`. A primeira entrada do `CHANGELOG.md` cita esse commit.
4. **Medição da partida rápida:** feita por um agent novo que segue só o README. O relógio começa no `git clone` do template e termina no primeiro login por e-mail na web local. O tempo e os passos vão para o `tasks.md`.
5. **README de arquivo do tc96-core:** escrito e commitado pela conversa principal no worktree `tc96-core/.claude/worktrees/core-umbrella` (branch `feat/core-architecture`). Quem marca o repositório como arquivado no GitHub é o dono.

### Notas da revisão da fase 1 (2026-11-14)

- A regra "packages nunca importam apps" (MONO-02) do `vite.config.ts` passou a cobrir `packages/auth/**` e `packages/tooling/**`.
- Fase 2 (T15): `@tc96/auth-testing/schema` importa `@tc96/auth-schemas/tables`, que sai nesta fase. O arquivo entra na superfície da T15, ou o kit sai junto.
- Fase 3: tirar o filtro `MANIFESTED` de `packages/tooling/package-checks/test/manifest.test.ts`, quando todo workspace tiver manifesto; avaliar `entrySource` de `entry-files.ts`, que ficou sem uso; o comentário do JSX em `package-entries.ts` não deve sugerir que guarda o build de produção (ninguém mais builda os pacotes).

### Notas da revisão da fase 2 (2026-11-14), entram na fase 3

- Teste estrutural em `@tc96/database`: toda tabela com `updated_at` tem `onUpdateFn` (o `$onUpdate` não aparece no snapshot); a lista de colunas de cada uma das seis tabelas de auth fica fixa (o que os 21 testes da fábrica guardavam; `invitations` e as colunas OAuth de `accounts` não são exercitadas em runtime); apagar um usuário apaga sessões, contas e membros, e apagar uma organização deixa `active_organization_id` nulo.
- Regra de tipos: um `sdk` pode importar `infra` só como tipo (`import type`), declarado em `devDependencies`; o runner de fronteiras (T30) trata assim, e a ADR-0007 registra.

### Notas da revisão da fase 3 (2026-11-14)

- O runner resolve imports relativos (sair do workspace é violação) e aplica a matriz, as declarações e MONO-02 também a `test/**`.
- Exceção aceita pelo planejador: um teste de um `sdk` pode importar `infra` em runtime (declarado em `devDependencies`) para montar o banco que injeta (`createTestDb`), como fazem os testes de `@tc96/auth-config` e `@tc96/auth-api`.
- O B12 (sem Vite+) vale em todo workspace, não só na raiz.
- Limite conhecido: `@tc96/ui` não tem `platform`, porque os `exports` dele são curingas; `.astro` e arquivos de configuração não são lidos (README do runner).

### Notas da revisão da fase 4 (2026-11-14)

- O `init` gera um `BETTER_AUTH_SECRET` por projeto: troca o placeholder público do `.env.example` ao criar o `.env` (gravado com `wx` e modo `0600`, nunca sobre um `.env` existente). O `docker-compose.yml` não tem mais segredo literal: a api lê `apps/api/.env` por `env_file`.
- Cada falha do `init` diz o passo que quebrou e o que falta rodar; o banco sobe com `docker compose up -d --wait db`.
- O check de drift pula `## Unreleased` e versões prerelease, usa a maior versão, e o `fetch` tem timeout de 10 s.

### Resultado da fase 5 (2026-11-14)

- **Partida rápida (AC-12):** um agent novo, seguindo só o README, foi do `git clone` do `feat/template` (dd7ae3b) a uma sessão de login por e-mail em **87 segundos** (`bun install` ~2 s, `template:init acme` ~8 s com Docker e migrations, `bun run check` ~47 s, servidores ~3 s). O `BETTER_AUTH_SECRET` gerado não era o placeholder, e a limpeza foi completa. Os problemas de README que ele achou foram corrigidos: páginas e rota de auth nomeadas, como parar o `astro dev`, a duração do check, o primeiro commit, e o log do segredo reescrito.
- **Teste de mesa (AC-13):** um agent novo, só com o `AGENTS.md`, colocou certo os dez exemplos (os nove kinds e uma melhoria genérica do template). As dúvidas dele viraram regras no `AGENTS.md`: família de um domínio novo, helpers de teste de infra em `./testing`, runner que abre o banco, ação que recebe o cliente Better Auth, semver do CHANGELOG.
- **Decidido pelo dono (2026-11-14):** a demo `signup.astro` (`features/signup`) foi refeita como o exemplo de formulário de referência do template, `/form-example` (`features/form-example`): TanStack Form, um schema Zod como fonte única das regras e componentes `@tc96/ui`; a rota `/signup`, que colidia com o `/sign-up` de auth, saiu.
