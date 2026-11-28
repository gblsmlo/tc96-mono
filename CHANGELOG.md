# CHANGELOG do template tc96-mono

A versão mais nova primeiro. Cada versão é uma seção `## <semver> — <data>`, com uma linha por mudança e uma linha `Ação no projeto:` quando o projeto nascido do template precisa portar algo à mão. O major sobe quando uma mudança exige ação do projeto. Um projeto guarda em `.tc96-template.json` a versão de que nasceu, e `bun run template:check` lista as entradas posteriores a ela.

## 1.0.0 — 2026-11-28

- Ports and adapters (ADR-0011): o domínio declara as portas (`src/gateway.ts`), as regras puras (`src/rules.ts`) e os casos de uso (`src/use-cases.ts`, no formato `(porta, input)`), e não importa mais a infra. Os stores de `@tc96/database/stores` (`createUserStore`, `createTaskStore`) implementam as portas, e o `apps/api/src/app.ts` os monta e entrega aos módulos. Saem `repository.ts` e os `service.ts` do api; nenhum módulo abre transação ou chama `withOrganization`.
- O contrato do domínio passa a ser escrito à mão; saem os schemas do drizzle-zod de `@tc96/database/schemas` e a dependência `drizzle-zod`. `test/contracts.test.ts` do database falha quando contrato e tabela divergem em chave, tipo ou nulidade, ou quando a tabela ganha uma coluna sem decisão.
- `@tc96/boundaries`: `domain` só importa `contract`; `infra` importa um `domain` só com `import type`, em `devDependencies`; um teste de infra pode compor o domínio; o B4 passa a ler `devDependencies`.
- Os testes com banco de `users` vão para `packages/infra/database/test/stores/`, com os casos de uso reais; um teste novo prova o `for update` em ordem de `members.id` pelo SQL capturado. O domínio testa as regras e os casos de uso sem banco.
- `tasks` (TASKS-01): a capacidade de tasks da organização, o domínio de referência para uma tabela de tenant. Inclui o recurso `task` (todo papel), as rotas `GET /tasks`, `POST /tasks`, `PATCH /tasks/:id`, a página `/tasks` do admin e o `managesSomething` do `@tc96/auth-config` ignorando `task`.
- Ação no projeto: portar a ADR-0011 em cada domínio do projeto.
  - Escrever o contrato à mão, a partir dos schemas que ele derivava.
  - Mover o SQL do `repository.ts` para um store em `@tc96/database/src/stores/`, que implementa uma porta nova em `src/gateway.ts`.
  - Passar as regras para `src/rules.ts` e as funções para `src/use-cases.ts`, com a porta como primeiro argumento.
  - No api, montar o store no `app.ts` e passá-lo ao módulo no lugar do `db`, e apagar o `service.ts`.
  - Tirar `drizzle-zod` do database, mover os testes com banco do domínio para `test/stores/` do database e copiar `test/contracts.test.ts`.
  - Por último, `bun install`, `bun run lint:generate` e `bun run check`. O tasks é opcional: porte se o produto quiser a capacidade.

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
