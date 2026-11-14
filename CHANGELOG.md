# CHANGELOG do template tc96-mono

A versão mais nova primeiro. Cada versão é uma seção `## <semver> — <data>`, com uma linha por mudança e uma linha `Ação no projeto:` quando o projeto nascido do template precisa portar algo à mão. O major sobe quando uma mudança exige ação do projeto. Um projeto guarda em `.tc96-template.json` a versão de que nasceu, e `bun run template:check` lista as entradas posteriores a ela.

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
