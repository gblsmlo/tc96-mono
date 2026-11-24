# CHANGELOG do template tc96-mono

A versão mais nova primeiro. Cada versão é uma seção `## <semver> — <data>`, com uma linha por mudança e uma linha `Ação no projeto:` quando o projeto nascido do template precisa portar algo à mão. O major sobe quando uma mudança exige ação do projeto. Um projeto guarda em `.tc96-template.json` a versão de que nasceu, e `bun run template:check` lista as entradas posteriores a ela.

## 1.1.0 — 2026-11-24

- Pacotes vindos do lemind, sem domínio jurídico (PKG-01): `@tc96/helpers`, `@tc96/vocabulary`, `@tc96/resend`, `@tc96/storage` e `@tc96/ai` em `packages/infra`; `@tc96/env-leak-check`, `@tc96/dev-proxy` e `@tc96/lint-rules` em `packages/tooling`.
- Domínios `@tc96/activity` (trilha de atividade por registro) e `@tc96/jobs` (fila de tarefas no Postgres), com as tabelas de tenant `activity_events` e `jobs` e as migrations `0004` e `0005`.
- O admin tem o TanStack Query: um `QueryClient` por router, no contexto das rotas, com a integração SSR do TanStack Router.
- `@opentelemetry/api` e `@opentelemetry/sdk-trace` passam para o catálogo da raiz.

## 1.0.0 — 2026-11-24

- As páginas de auth da web (`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`) renderizam os blocos de auth do tc96-ui (`Login6`, `Signup6`, `ForgotPassword6`, `ResetPassword6` em `packages/ui/src/blocks`), com `components.json` na raiz para o `@tc96/cli`, e chamam `@tc96/auth-actions` direto. Sai o pacote `@tc96/auth-forms`.
- O destino depois do login sai da URL: a web não lê nem escreve `?redirect=`, vai sempre para a home do admin, e o admin guarda a página pedida num cookie próprio (`HttpOnly`, `SameSite=Lax`, 10 minutos) que a home lê uma vez. O nome do cookie vem da nova variável obrigatória `RETURN_TO_COOKIE_NAME` do admin. Todas as páginas de auth mandam `no-referrer`, e o login navega uma vez só (#93).
- O api serve o documento OpenAPI em `GET /openapi/json` e a referência Scalar em `GET /openapi`.
- O `Button` usa `outline-hidden` no lugar de `outline-none`: o foco continua visível em forced colors.
- Ação no projeto: defina `RETURN_TO_COOKIE_NAME` no `.env` do admin (e em cada ambiente de deploy) com um nome do projeto, como `acme_return_to`, nunca o `tc96_return_to` do exemplo: dois apps nascidos do template no mesmo host leriam o cookie um do outro, e sem a variável o admin não sobe. Porte também as páginas de auth, o cookie de retorno e a remoção do `@tc96/auth-forms` se o projeto ainda usa o fluxo antigo.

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
