---
feature: tpl-01-template
adr: ADR-0007, ADR-0008
source: .specs/TEMPLATE.md
status: Draft
---

# TPL-01 · tc96-mono como template de partida: auth como fonte, tabelas concretas, fronteiras por manifesto, Bun como toolkit e partida rápida (ondas 1 a 5)

Legenda: **Fato** = lido no código, com `caminho:linha` (relativo à raiz do tc96-mono, worktree `core-umbrella-adoption`; os do tc96-core levam o prefixo `tc96-core:`, relativos ao worktree `core-umbrella`); **Decidido** = o que `.specs/TEMPLATE.md` (seções 3 a 7, fechadas pelo dono em 2026-11-14) diz, transcrito sem redesenho; **`(proposed)`** = corte, ordem, nome ou forma que o redator derivou e que ninguém decidiu ainda; **Lacuna** = `[GAP: … — decides: quem]`. O que não leva marca em "Fornece" é Decidido. Esta feature cobre as ondas 1 a 5 da seção 7 do `TEMPLATE.md`. A onda 0 são as ADRs `.specs/adr/0007-tc96-mono-as-kickoff-template.md` e `.specs/adr/0008-bun-runtime-and-toolkit-in-the-template.md`, escritas em paralelo e citadas aqui sem ter sido lidas: esta spec as trata como Proposed. A ordem das ondas é "Proposta de ordem" no próprio `TEMPLATE.md` (seção 7), então cada dependência entre ondas escrita abaixo é `(proposed)`.

### Resumo

O tc96-mono deixa de consumir a família de auth do tc96-core como tarballs vendorizados e passa a possuí-la: os seis pacotes entram como fonte em `packages/auth/*` (`@tc96/auth-<responsabilidade>`), as seis tabelas de auth viram tabelas concretas em `@tc96/database`, e a fachada, o `vendor/`, os `overrides` e toda a maquinaria de release saem. Todo workspace passa a declarar a taxonomia unificada (`app`, `domain`, `infra`, `contract`, `sdk`, `client`, `runner`, `kit`) num manifesto `tc96`, lido por `@tc96/boundaries` e `@tc96/package-checks` (`packages/tooling/*`), e o Vite+ sai a favor do toolkit do Bun. Um comando de inicialização, um CHANGELOG, um arquivo de versão e um check de drift fazem do repositório um template de que um projeto novo nasce, com `AGENTS.md` e README que ensinam onde vai cada código. O consumidor é o projeto SaaS novo (e os agents que o constroem), não um pacote publicado.

### Objetivos e não objetivos

- **Objetivos:**
  1. Onda 1: os seis pacotes como fonte em `packages/auth/*`, usados pela api e pela web; saem `vendor/`, os `overrides`, os `file:` e a fachada; entram a T48 e a T49 da CORE-04 (fase 6 de `tc96-core:.specs/features/CORE-04-architecture/tasks.md:207` e `:209`), que esta feature assume.
  2. Onda 2: tabelas de auth concretas em `@tc96/database`, DDL idêntica à que `authSchema({ users })` gera; `@tc96/auth-schemas` só com validadores.
  3. Onda 3: Vite+ fora; `bun fmt` e `bun test`; `@tc96/boundaries`, o leitor de manifesto, `checkEntries` e `@tc96/test-kit` em `packages/tooling/*`; manifestos com a taxonomia unificada; as regras do `vite.config.ts` da raiz viram regras do runner; admin e web no `vite` original.
  4. Onda 4: repositório template no GitHub; um comando de inicialização; CHANGELOG do template; arquivo de versão por projeto; check de drift.
  5. Onda 5: `AGENTS.md` e README do tc96-mono; README de arquivo no tc96-core.
- **Não objetivos:**
  - As ADRs 0007 e 0008 e esta spec e o `tasks.md`: onda 0, do planejador e do dono.
  - Publicar qualquer pacote no npm, manter lockstep, tag `core-auth-v*` ou release: o modelo de template os aposenta (`TEMPLATE.md`, seção 3).
  - Mudar o lemind: ele fica com a cópia dele (`TEMPLATE.md`, seção 3).
  - Arquivar o tc96-core no GitHub: a feature entrega o README de arquivo; o ato de arquivar fica com o dono depois do aceite da onda 5 (proposed).
  - O mecanismo de volta ao SSOT (gatilho da seção 6): a feature só deixa a extração mecânica pelas fronteiras da seção 5; nenhum código de extração.
  - Mudança de comportamento em `actions`, `hooks`, `forms`, `config` e `api`, além do que esta spec lista (importes, manifesto, `./env`, `AuthSchema`).
  - Um `bun lint` estável: o `bunfig.toml [lint]` é só gerado e preparado (`TEMPLATE.md`, seção 4).
  - Renomear o banco, o usuário do banco ou o nome da stack do compose na inicialização: só o escopo `@tc96` é renomeado (proposed).
  - As demais tarefas da fase 6 do tc96-core (T45, T46, T47, T50, T51, T52): tratam de `.d.ts`, tarball e publicação, ou de cortes menores, e ficam com o tc96-core arquivado (proposed; o pedido nomeia só a T48 e a T49).

### Consome

| Item | De quem | Onde está definido |
| --- | --- | --- |
| Taxonomia unificada, o que muda, o que sai, o Bun como toolkit, ondas e "Pronto quando" | dono (2026-11-14) | `.specs/TEMPLATE.md` seções 3 a 7 |
| Decisão "template no lugar do SSOT" (substitui 0001, 0002 e 0005; refina 0003 e 0006) | ADR-0007 (a escrever, Proposed) | `.specs/adr/0007-tc96-mono-as-kickoff-template.md` |
| Decisão "Bun como runtime e toolkit do template" (estende a 0004; tira o Vite+) | ADR-0008 (a escrever, Proposed) | `.specs/adr/0008-bun-runtime-and-toolkit-in-the-template.md` |
| Kinds, manifesto `tc96`, regras 1 a 7, `packages/tooling`, `[lint]` gerado; família de auth; toolchain Bun | ADR-0006, ADR-0003, ADR-0004, importadas do tc96-core | `.specs/adr/0001` a `0006` (`TEMPLATE.md` seção 1) |
| Fonte dos seis pacotes (`schemas`, `config`, `api`, `actions`, `hooks`, `forms`) | tc96-core | `tc96-core:packages/auth/{schemas,config,api,actions,hooks,forms}` (`tc96-core:AGENTS.md:9-16`) |
| Fonte do tooling: `boundaries`, `package-checks` (leitor, scans, `checkEntries`) e `test-kit` | tc96-core | `tc96-core:packages/tooling/{boundaries,package-checks,test-kit}` (`tc96-core:AGENTS.md:19-25`; READMEs de `boundaries:3-12` e `package-checks:3-15`) |
| Colunas, FKs e índices das seis tabelas | tc96-core | `tc96-core:packages/auth/schemas/src/tables/auth-tables.ts:22-62` e o `auth-columns` que ele importa (`:2-11`; este não foi dado ao redator) |
| Linha de base do DDL: migrations e snapshot já gerados | `@tc96/database` | `packages/infra/database/drizzle/` (`AGENTS.md:13`) |
| Banco de teste (PGlite) para os testes de `config` e `api` | `@tc96/database` | export `./testing` em `packages/infra/database/package.json:11`; a forma do helper (`src/testing.ts`) não foi dada |
| `@tc96/config` (`tsconfig.base.json`, `tsconfig.react.json`) | tc96-mono | `AGENTS.md:19` |
| `[fmt]` e `[lint]` do `bunfig.toml` | tc96-core | `tc96-core:bunfig.toml:9-14` e `:24-31` (citados pela CORE-04, não abertos) |
| T48 e T49 | CORE-04 do tc96-core | `tc96-core:.specs/features/CORE-04-architecture/tasks.md:207`, `:209` |
| Regras de dependência de hoje (as do `vite.config.ts`) que o runner substitui | tc96-mono | `vite.config.ts:3-6`, `:28-66` |

### Fornece

#### 1. Seis workspaces `@tc96/auth-*` como fonte (onda 1)

- **Shape:**

  | Workspace | Pasta | `kind` | `platform` por entrada | `exports` (`./src`) | Dependências da família |
  | --- | --- | --- | --- | --- | --- |
  | `@tc96/auth-schemas` | `packages/auth/schemas` | `contract` | `./validators`: `isomorphic`; `./env`: `isomorphic` (proposed, T49) | `./validators` → `./src/validators/index.ts`; `./env` → `./src/env/index.ts` (proposed: a entrada `./tables` sai com as tabelas, `./validators` mantém o nome da origem) | nenhuma |
  | `@tc96/auth-config` | `packages/auth/config` | `sdk` | `.`: `server` | `.` → `./src/index.ts` (`createAuth`, `authEnv`) | `auth-schemas`; `@tc96/database` só para o tipo (proposed, ver "`AuthSchema`") |
  | `@tc96/auth-api` | `packages/auth/api` | `sdk` | `.`: `server` | `.` → `./src/index.ts` (`authPlugin`) | `auth-config`, `auth-schemas` |
  | `@tc96/auth-actions` | `packages/auth/actions` | `client` | `.`: `browser`; `./server`: `server` | `.` → `./src/index.ts`; `./server` → `./src/server.ts` | `auth-schemas` |
  | `@tc96/auth-hooks` | `packages/auth/hooks` | `client` | `.`: `browser` | `.` → `./src/index.ts` | `auth-actions` (sem `auth-schemas`, T48) |
  | `@tc96/auth-forms` | `packages/auth/forms` | `client` | `.`: `browser` | `.` → `./src/index.ts` | `auth-hooks`, `auth-actions`, `auth-schemas` |

  As arestas da família são as de origem (`forms → hooks → actions → schemas` no cliente, `api → config → schemas` no servidor; `tc96-core:AGENTS.md:113`), menos a que apontava para `./tables` e menos a de `hooks` para `schemas` (T48). O declarado em cada `package.json` é exatamente o que o `src/**` importa (B3 e B14).

  `package.json` de cada workspace, no padrão interno de `packages/core/users/package.json:2-24` (exemplo, `actions`; as versões são as de `actions` em `tc96-core:packages/auth/actions/package.json:44-53`, com `catalog:` trocado pela versão fixada, ver "Versões"):

  ```jsonc
  {
    "name": "@tc96/auth-actions",
    "version": "0.0.0",
    "private": true,
    "type": "module",
    "exports": { ".": "./src/index.ts", "./server": "./src/server.ts" },
    "tc96": { "family": "auth", "kind": "client", "platform": { ".": "browser", "./server": "server" } },
    "scripts": { "typecheck": "tsc --noEmit", "test": "bun test" },
    "dependencies": { "@tc96/auth-schemas": "workspace:*" },
    "devDependencies": {
      "@tc96/config": "workspace:*",
      "@tc96/package-checks": "workspace:*",
      "@types/bun": "1.4.4",
      "better-auth": "1.7.14",
      "typescript": "7.0.2"
    }
  }
  ```

  - O manifesto `tc96` segue a seção "Manifesto `tc96` unificado" (item 4); `auth-forms` leva `"forbidden": ["@tc96/ui", "@base-ui/react", "lucide-react"]`.
  - Cada workspace traz `tsconfig.json` que estende `@tc96/config/tsconfig.base.json` (`tsconfig.react.json` em `hooks` e `forms`), sem `paths` (`AGENTS.md:19`, `:41`).
  - **Não têm** `build`, `pack:check`, `files`, `publishConfig`, `repository`, `license`, `sideEffects`, `tsconfig.build.json` nem `dist/` (proposed: campos de publicação, sem consumidor). `version` é `0.0.0`, sem lockstep.
  - **Barris:** `export * from './<arquivo>'`, nunca `export { x } from`, como na origem (`tc96-core:AGENTS.md:109`); o bundle da api (`bun build --target bun`) passa a ler a fonte, e o teste de bundle de `checkEntries` (item 6) guarda a regra.
  - **Testes:** cada `test/*.test.ts` da origem vem junto, menos `test/pack.test.ts`; `test/entries.test.ts` vira uma chamada de `checkEntries` com a lista pública fixa por entrada (`actions`: `.` com `AUTH_ERROR_MESSAGES`, `EMAIL_TAKEN_CODE`, `authErrorMessage`, `authFeedback`, `loginUrl`, `redirectTo`, `signInWithEmail`, `signOut`, `signOutThroughProxy`, `signUpWithEmail`; `./server` com `fetchSessionUser`, `loginUrl`, `proxyAuthRequest`; as listas dos outros cinco vêm com os testes de origem). `hooks` e `forms` mantêm o `bunfig.toml` próprio com `[test] preload` apontando para o `@tc96/test-kit` (se o nome do pacote não alcançar o preload no Bun 1.4.4, o caminho relativo de `node_modules/@tc96/test-kit/…` e o registro da escolha, proposed); os pacotes sem DOM seguem sem preload e com `test/no-dom.test.ts` (`tc96-core:AGENTS.md:122`).
  - **Raiz:** `workspaces` ganha `packages/auth/*` (e `packages/tooling/*`, item 5).
  - **Consumidores:** `@tc96/api` troca `@tc96/core-server` por `@tc96/auth-config` (`createAuth`, `authEnv`) e `@tc96/auth-api` (`authPlugin`), direto, nos imports de `apps/api/src` e de `apps/api/test` (cinco, segundo `tc96-core:.specs/features/CORE-04-architecture/tasks.md:164`); o tipo `Auth` vem de onde a fachada o re-exportava (`config` ou `api`, um só define). `@tc96/web` troca `@tc96/core-auth-{actions,hooks,forms}` por `@tc96/auth-{actions,hooks,forms}` e `workspace:*`; `@tc96/database` deixa de depender de qualquer `auth-*` (item 2).
  - **T48:** `@tc96/auth-hooks` não declara `@tc96/auth-schemas` (não o importa) e o runner passa a recusar dependência declarada que nenhum `src/**` usa (B14).
  - **T49:** `authClientEnv` (o env que a web expõe ao navegador) sai de `auth-config` para uma entrada isomórfica, `./env` de `@tc96/auth-schemas` (proposed, a forma que a T49 propõe). A forma de `authClientEnv` é a da origem e não muda; só muda de lugar.
  - **`AuthSchema`:** o tipo `{ users } & ReturnType<typeof authSchema>` (`tc96-core:packages/auth/schemas/src/tables/auth-tables.ts:65`) perde a fábrica. O `createAuth(db, { schema, … })` passa a tipar `schema` com as sete tabelas de `@tc96/database/schemas` (`users` e as seis de auth), por `import type` de `@tc96/database` dentro de `auth-config` (proposed: sdk pode importar infra pela matriz, e `@tc96/database` nunca importa `auth-*`, então não há ciclo).
  - **Versões (proposed):** cada dependência de terceiros usa a versão exata que o template já fixa para ela (`zod 4.6.7`, `drizzle-orm 0.45.4`, `better-auth 1.7.14`, `elysia 1.4.30`, `react 19.3.1`, `@tanstack/react-form 1.33.5`, `@types/bun 1.4.4`, `@electric-sql/pglite 0.5.12`, `typescript 7.0.2`); as que o template ainda não fixa (`happy-dom`, `@happy-dom/global-registrator`, `@testing-library/*`) vêm do `catalog` do tc96-core. Os `catalog:` dos manifestos copiados viram a versão exata, e o `catalog` da raiz guarda só o `vite` (item 8). Nada mais de `peerDependencies` para `drizzle-orm`, `better-auth`, `elysia`, `zod`, `react` e `@tanstack/react-form` (proposed: o motivo de peer era o pacote publicado; no workspace privado uma cópia só é garantida pelo `bun install`).
  - **Fora do tc96-mono:** `@tc96/core-auth-testing` (fixture de schema e migrations): os testes de `config` e `api` usam o banco de teste de `@tc96/database` (`./testing`). Se o helper não aplicar as migrations de `drizzle/`, a tarefa o estende (proposed).
- **Invariants:**
  - todo valor de `exports` de um workspace `@tc96/auth-*` começa com `./src/`, e nenhum desses workspaces tem script `build`, `files` ou pasta `dist/`;
  - nenhum arquivo versionado cita `@tc96/core-auth-`, `@tc96/core-server` ou `vendor/tc96-core` fora de `.specs/**` (varredura, proposed: `.specs/**` é o histórico);
  - `packages/auth/hooks/package.json` não tem `@tc96/auth-schemas` em nenhum campo de dependência, e uma dependência de `packages/auth/*` declarada em `dependencies` que nenhum `src/**` importa falha B14;
  - `@tc96/auth-schemas` importa só `zod` em `src/**`, nas duas entradas;
  - `@tc96/auth-actions` exporta de `.` exatamente os dez valores acima e de `./server` exatamente os três, e `loginUrl` tem a mesma assinatura nas duas;
  - nenhum client (`actions`, `hooks`, `forms`) nem o `@tc96/web` declara `@tc96/auth-config` (T49);
  - todo `test/*.test.ts` da origem, exceto `pack.test.ts`, existe no destino (proposed: guarda que a migração não perde teste);
  - a api importa `@tc96/auth-config` e `@tc96/auth-api` direto, e a web não tem dependência `file:`.
- **Errors:** um import de arquivo interno de outro pacote (`@tc96/auth-forms/src/…`) falha na resolução, porque `exports` é fechado (`FSD-API-01`, `tc96-core:AGENTS.md:108`); um import que viola a matriz, uma dependência não declarada ou sem uso aparece como violação do runner (item 5).

#### 2. Tabelas de auth concretas em `@tc96/database` (onda 2)

- **Shape:** `packages/infra/database/src/schemas/auth.ts` declara, como `pgTable` concretas (sem fábrica e sem `authSchema`), as seis tabelas `organizations`, `sessions`, `accounts`, `verifications`, `members` e `invitations`, importando `users` de `./users` (hoje `auth.ts:1-2`). Os nomes exportados continuam os de `auth.ts:9`, então `import * as schema from '@tc96/database/schemas'` segue entregando `users` mais as seis (`AGENTS.md:17`).
  - A DDL é a que `authSchema({ users })` gera, e a definição a copiar é a de `tc96-core:packages/auth/schemas/src/tables/auth-tables.ts:22-62` com o `auth-columns` que ela usa (as colunas não são reproduzidas aqui; a prova é o `db:generate`):
    - `id` de cada tabela: `integer().primaryKey().generatedAlwaysAsIdentity()` (`auth-tables.ts:13`);
    - `createdAt` em `organizations`, `members` e `invitations`; `timestamps` completo em `sessions`, `accounts` e `verifications` (`auth-tables.ts:26`, `:31`, `:35`, `:39`, `:45`, `:54`);
    - índices e nomes: `sessions_user_id_idx` (`userId`), `accounts_user_id_idx` (`userId`), `verifications_identifier_idx` (`identifier`), `members_organization_id_idx` (`organizationId`), `members_user_id_idx` (`userId`), `invitations_organization_id_idx` (`organizationId`), `invitations_email_idx` (`email`) (`auth-tables.ts:32`, `:36`, `:40`, `:47-48`, `:56-57`);
    - os nomes das FKs seguem a convenção do drizzle-kit (`<tabela>_<coluna>_<alvo>_<coluna>_fk`), derivada só dos nomes (`auth-tables.ts:19-20`).
  - `@tc96/database` perde a dependência `@tc96/core-auth-schemas` (`packages/infra/database/package.json:21`) e não ganha nenhuma `@tc96/auth-*`. Some a exceção "infra importa um pacote de auth" (`TEMPLATE.md` seção 3; hoje em `AGENTS.md:36`).
  - `@tc96/auth-schemas` fica só com os validadores (e `./env`, item 1).
  - Nenhuma migration nova: `drizzle/` fica como está.
- **Invariants:**
  - `bun run db:generate` responde `No schema changes` (a prova da onda 2) e não escreve arquivo em `drizzle/` (diff vazio);
  - `packages/infra/database/test/drift.test.ts` passa (`AGENTS.md:13`);
  - `packages/infra/database/package.json` não tem dependência `@tc96/auth-*` ou `@tc96/core-auth-*`, e nenhum `src/**` de `packages/infra/*` as importa (matriz: infra não importa `sdk` nem `client`, nem `contract`, ver item 5);
  - `@tc96/database/schemas` exporta os mesmos sete nomes de tabela de antes;
  - `db:seed` e `test/tenancy.test.ts` passam sem mudança (`AGENTS.md:13`, `:14`);
  - `createAuth` segue com `usePlural` e `generateId: 'serial'` (`AGENTS.md:17`): nenhum teste de `config` ou `api` muda de expectativa por causa das tabelas.
- **Errors:** uma coluna alterada aqui sem `db:generate` falha o `drift.test.ts`; uma coluna que diverge do que o Better Auth espera falha os testes de `config` e `api` sobre o banco de teste migrado. A regra "não edite as colunas aqui; mude no tc96-core" (`AGENTS.md:17`) cai: as colunas passam a ser do projeto, e `npx auth generate` e `auth migrate` continuam proibidos (proposed: a migration segue só pelo drizzle-kit).

#### 3. O que sai (ondas 1 e 3)

- **Shape:**
  - **Saem do tc96-mono:** `vendor/tc96-core/` inteiro (sete tarballs e o README, `vendor/tc96-core/README.md:5-13`); as seis entradas `@tc96/core-auth-*` de `overrides` na raiz (`package.json:40-45`); as dependências `file:` (`packages/infra/database/package.json:21`, `apps/api/package.json:18`, `apps/web/package.json:17-19`); o uso da fachada `@tc96/core-server`; os trechos de `AGENTS.md` sobre tarballs, `overrides` e a fachada (`AGENTS.md:17-18`, `:44`).
  - **Não entram no tc96-mono:** `@tc96/release`, `publish.yml`, `release-check.yml`, `checkPackedTarball` e todo `test/pack.test.ts`, lockstep e tags `core-auth-v*`, `@tc96/consumer-check`, `@tc96/core-auth-testing`, `@tc96/core-server`, `build`, `dist/` e `tsconfig.build.json` por pacote, `pack:check`, `release`, `release:check` (`TEMPLATE.md` seção 3; ficam no histórico do tc96-core).
  - O pin `packageManager` `bun@1.4.4` e as imagens `oven/bun:1.4.4-alpine` ficam (proposed: o motivo do pin eram os tarballs `file:`, mas nada pede descer, e o `bunfig.toml [fmt]` roda sob o Bun 1.4.4).
- **Invariants:**
  - `bun install --frozen-lockfile` fecha, com o `bun.lock` regenerado para os workspaces novos;
  - nenhum `Dockerfile`, `docker-compose.yml` ou workflow cita `vendor/tc96-core` nem copia a pasta (os Dockerfiles e o compose não foram dados ao redator; a varredura do item 1 os cobre);
  - `.github/workflows/check.yml` continua rodando só `bun run check` (`AGENTS.md:44`).
- **Errors:** uma referência remanescente a um nome removido falha a varredura do item 1.

#### 4. Manifesto `tc96` unificado (onda 3)

- **Shape:** campo `"tc96"` no `package.json` de todo workspace da lista `workspaces` da raiz (a raiz não é workspace e não o tem).
  ```ts
  type Tc96Kind = 'app' | 'domain' | 'infra' | 'contract' | 'sdk' | 'client' | 'runner' | 'kit'
  type Tc96Platform = 'isomorphic' | 'browser' | 'server'
  type Tc96Manifest = {
    family: string | null
    kind: Tc96Kind
    platform?: Record<string /* entrada de exports: '.', './server', './validators' */, Tc96Platform>
    forbidden?: string[] // nomes npm que o workspace nunca importa, subcaminhos inclusos
  }
  ```
  O kind `core` da ADR-0006 vira `contract`. `facade` sai com a fachada (proposed: a lista que a seção 5 do `TEMPLATE.md` mantém da ADR-0006 é `family`, `kind`, `platform` por entrada e `forbidden`).
  - **Valores por workspace:**

    | Workspace | Pasta | `kind` | `family` |
    | --- | --- | --- | --- |
    | `@tc96/api`, `@tc96/admin`, `@tc96/web` | `apps/*` | `app` | `null` |
    | `@tc96/users` | `packages/core/users` | `domain` | `users` (proposed: uma família por pasta de domínio, para a regra 5 valer entre domínios) |
    | `@tc96/database`, `@tc96/env`, `@tc96/observability` | `packages/infra/*` | `infra` | `null` |
    | `@tc96/auth-schemas` | `packages/auth/schemas` | `contract` | `auth` |
    | `@tc96/auth-config`, `@tc96/auth-api` | `packages/auth/{config,api}` | `sdk` | `auth` |
    | `@tc96/auth-actions`, `@tc96/auth-hooks`, `@tc96/auth-forms` | `packages/auth/{actions,hooks,forms}` | `client` | `auth` |
    | `@tc96/config` | `packages/config` | `kit` | `null` |
    | `@tc96/test-kit`, `@tc96/package-checks` | `packages/tooling/*` | `kit` | `null` |
    | `@tc96/boundaries`, `@tc96/template` (proposed, item 9) | `packages/tooling/*` | `runner` | `null` |
    | `@tc96/ui`, `@tc96/utils` | `packages/ui`, `packages/utils` | `ui` (`@tc96/ui`: plataforma `browser`; `@tc96/utils`: `isomorphic`) — decisão 2 abaixo (proposed: `contract`, o único kind que `app`, `domain`, `sdk` e `client` podem todos importar; mas `contract` é "isomórfico" e `ui` é React no navegador) | `null` |

  - **Taxonomia (Decidido, seção 5 do `TEMPLATE.md`):**

    | Kind | Onde | Pode importar |
    | --- | --- | --- |
    | `app` | `apps/*` | tudo, menos outro app (entre apps, só `import type`) |
    | `domain` | `packages/core/*` | `infra`, `contract` |
    | `infra` | `packages/infra/*` | outro `infra` abaixo; nunca `domain`, `sdk`, `client` |
    | `contract` | isomórfico, compartilhado | só bibliotecas isomórficas (`zod`) |
    | `sdk` | roda no processo da api | `contract`, `infra`, `sdk` abaixo na família |
    | `client` | fala com a api por HTTP | `contract`, `client` abaixo na família |
    | `runner` | `packages/tooling/*`, processo próprio | tudo; ninguém o importa |
    | `kit` | `packages/tooling/*`, `packages/config` | `contract`, `kit`; só em `devDependencies` de quem não é tooling |

    Leitura (proposed): a coluna "Pode importar" é uma lista fechada, então `infra` não importa `contract` e `contract` não importa outro `contract`; `app` não importa `runner` (ninguém o importa); a matriz vale para `src/**`, e `test/**` responde só às regras de kit e runner. Continuam valendo da ADR-0006: as arestas são as dependências declaradas e acíclicas; `sdk` e `client` nunca se importam; nada de import entre famílias (a composição é no app, por injeção); a plataforma por entrada. A direção do template é `app → domain/sdk/client → contract/infra`.
  - **`platform` (proposed):** obrigatório, uma chave por entrada de `exports`, nos workspaces `contract`, `sdk` e `client`; opcional nos demais (os `exports` de `database`, `users` e `api` não têm plataforma decidida), e o B9 confere só o que está declarado. `exports` de um workspace da família de auth vale para `bun build` com o alvo da plataforma: `isomorphic` e `browser` → `browser`; `server` → `node`.
- **Invariants:**
  - todo workspace tem `tc96.kind` entre os nove valores e `tc96.family` explícito (`null` ou nome);
  - um workspace `contract`, `sdk` ou `client` tem `tc96.platform` com uma chave para cada chave de `exports`, nem mais nem menos;
  - o manifesto é a única fonte de família, kind, plataforma e `forbidden` do runner e do `checkEntries`: nenhuma lista de pacotes escrita à mão.
- **Errors:** manifesto ausente, `kind` ou plataforma fora dos valores, entrada de `exports` sem plataforma e plataforma sem entrada de `exports` falham o teste de `@tc96/boundaries` com `<caminho do package.json>: <o que falta> (<regra>)` (proposed, o formato de origem).

#### 5. `@tc96/boundaries` (`packages/tooling/boundaries`, onda 3)

- **Shape:**
  - `package.json`: `name` `@tc96/boundaries`, `private: true`, `tc96` `{ family: null, kind: 'runner' }`, fonte de `tc96-core:packages/tooling/boundaries`; importa `@tc96/package-checks` (runner → kit) para o leitor de manifesto e os scans.
  - CLI: `bun packages/tooling/boundaries/src/cli.ts` checa e lista cada violação (sai com 1 se houver); `--write-lint` regenera `bunfig.toml [lint]` (`tc96-core:packages/tooling/boundaries/README.md:5-8`). Root script `lint:generate` (item 8).
  - Lê o `package.json` de todo workspace e os `src/**` e `test/**` de `apps/*` e `packages/**` (proposed: a origem varria só `packages/**`; o template tem apps).
  - **Leitura dos arquivos (mantida da origem):** texto do fonte; conta `import … from`, `export … from`, `import '…'` e `import('…')`, `import type` incluso; especificador dentro de string conta; varre `*.ts` e `*.tsx`; pula `dist`, `node_modules`, `.test-output` e `drizzle`; o nome do pacote de `@scope/name/sub` é `@scope/name` (`tc96-core:.specs/features/CORE-04-architecture/spec.md`, item 2). Pula também `.astro`, `.output`, `.tanstack` e `routeTree.gen.ts`, os mesmos de `vite.config.ts:16-23` (proposed). Os `.astro` não são lidos (proposed: limite conhecido; um import que só existe num `.astro` não é visto).
  - **`@tc96/ui` sem `platform` (decidido na revisão da fase 3):** os `exports` dele são curingas (`./*`), que não apontam para um arquivo-fonte único, então o B9 não o varre; `@tc96/utils` declara `isomorphic`.
  - **Exceção do app (proposed):** um import entre apps vale só se for a instrução inteira `import type` ou `export type … from`; é como o admin importa `type App` da api (`AGENTS.md:40`).
  - **Checagens**, cada uma com fixture que prova a recusa (a numeração é a da origem; B10, da fachada, não existe aqui):

    | # | Regra | O que falha |
    | --- | --- | --- |
    | B1 | Manifesto | os casos do item 4 |
    | B2 | Matriz (item 4) | um import de `src/**` de um kind para um kind fora da lista "Pode importar" (por exemplo `client` → `sdk`, `infra` → `domain`, qualquer um → `app`) |
    | B3 | Declarado | import de pacote em `src/**` que não está em `dependencies` nem `peerDependencies`; `import type` aceita `devDependencies`; `test/**` aceita `devDependencies` também |
    | B4 | Acíclico | ciclo no grafo das dependências declaradas entre workspaces |
    | B5 | `sdk` e `client` | qualquer import entre os dois, nos dois sentidos |
    | B6 | Família | um `src/**` importa pacote de outra família, entre duas famílias não nulas |
    | B7 | Kit e runner | um kit em `dependencies` ou `peerDependencies` de um workspace que não é tooling; um runner em qualquer campo de dependência de qualquer workspace; um kit em `src/**` de quem não é tooling (em `test/**`, em `devDependencies`, vale) |
    | B8 | Runner | qualquer import de um runner, em `src/**` ou `test/**` |
    | B9 | Plataforma por entrada | tabela abaixo |
    | B11 | `forbidden` | um import de `tc96.forbidden`, subcaminho incluso, só em `src/**`; e o nome de `tc96.forbidden` em qualquer campo de dependência do `package.json` (issue #77) |
    | B12 | Raiz sem Vite+ | `vite-plus` ou qualquer pacote `@voidzero-dev/*` em qualquer campo de dependência, `overrides`, `resolutions`, `catalog` e `catalogs` do `package.json` da raiz, ou um `vite.config.{ts,mts,js,mjs}` na raiz (proposed: o `vite` original em `catalog` e `overrides` é permitido, porque admin e web o usam; a origem recusava `vite` também, e a ADR-0008 deve confirmar a mudança) |
    | B13 | `[lint]` gerado | `bunfig.toml [lint]` diferente do que `--write-lint` escreve |
    | B14 | Dependência sem uso | uma dependência em `dependencies` de `packages/auth/*` que nenhum `src/**` do workspace importa (T48; proposed: só `dependencies`, só a família de auth, porque os apps declaram pacotes que só o arquivo de configuração usa, como `nitro` e `@astrojs/react`) |

    Plataforma por entrada (B9; `tc96-core:AGENTS.md:42-48`):

    | Plataforma | Não pode usar |
    | --- | --- |
    | `isomorphic` | `node:*` e built-ins do Node sem prefixo (`fs`), `bun`, `Bun.*`, `window`, `document`, React |
    | `browser` | `node:*` e built-ins sem prefixo, `bun`, `Bun.*` |
    | `server` | `window`, `document`, React |

  - **Regras sem número, carregadas da origem (`tc96-core:AGENTS.md:102`; adaptação proposed):** todo `package.json` sob `apps/` e `packages/` está em `workspaces`; dois arquivos de `test/` com o mesmo conteúdo falham (um helper compartilhado vai para um kit); o `bunfig.toml` da raiz não tem `[test] preload`, e um workspace sem entrada `browser` não tem preload de DOM.
  - **As regras do `vite.config.ts` da raiz viram regras do runner (Decidido):** "`packages/` nunca importa `apps/`" (`vite.config.ts:3-6`, `:29-36`) é B2 (ninguém importa um `app`, fora o `import type` entre apps); "infra não importa domínio" (`:46-48`) é B2; "infra não importa `config`, `api` nem a fachada" (`:50-60`) é B2 (infra não importa `sdk` nem `client`). A regra `vite-plus/prefer-vite-plus-imports` (`:24-25`) some com o Vite+.
  - **`bunfig.toml [lint]`:** `ignorePatterns` (os de `vite.config.ts:16-23`) e `[lint.rules]` (os de `tc96-core:bunfig.toml:24-31`) escritos à mão; os `[[lint.overrides]]` ficam entre `# BEGIN generated by @tc96/boundaries (--write-lint)` e `# END generated`, um por workspace, com `no-restricted-imports` para cada outro workspace que o workspace não declara e para cada item de `tc96.forbidden`, mais um override de `packages/**` que proíbe todo runner; cada override repete o padrão de runner, porque um override posterior substitui o `no-restricted-imports` do anterior (proposed, a regra de geração da origem estendida a `apps/*`).
- **Invariants:**
  - nenhum `src/**` viola a matriz, e todo import de pacote está declarado;
  - nenhum `src/**` importa pacote de outra família;
  - nenhuma entrada declarada usa API proibida para a sua plataforma (o mesmo check de B9 roda em `checkEntries`, item 6);
  - `bunfig.toml [lint]` é igual ao que o runner gera;
  - o runner não depende de outro runner, e nenhum workspace depende dele.
- **Errors:** cada violação é uma linha `<arquivo relativo à raiz, com />: <especificador> (<o que a regra diz>)` (proposed, o formato de origem); o teste falha com a lista, que deve ser `[]`. `--write-lint` com manifesto inválido sai com código 1 sem escrever.

#### 6. `@tc96/package-checks` (`packages/tooling/package-checks`, onda 3)

- **Shape:** `@tc96/package-checks`, privado, `tc96` `{ family: null, kind: 'kit' }`, exportando o fonte TypeScript sem `dist/` (`tc96-core:packages/tooling/package-checks/README.md:3`). Entra só com o leitor do manifesto `tc96`, o scan de imports, o scan de plataforma e `checkEntries(spec)`. `checkPackedTarball` e `PackSpec` não entram.
  ```ts
  type Matcher = (specifier: string) => boolean
  type EntrySpec = {
    source?: string // padrão: o valor de `exports` da entrada (`./src/index.ts`, `./src/server.ts`) (proposed; a origem derivava src/index.ts e src/<x>/index.ts)
    values?: Matcher // especificadores não relativos que um import de valor pode usar (padrão: nenhum)
    types?: Matcher // idem para `import type` (padrão: nenhum)
    publicApi: readonly string[] // exports de runtime da entrada
    bundled: readonly string[] // especificadores soltos que o bundle construído importa
  }
  type EntriesSpec = { root: string; entries: Record<string /* entrada de exports */, EntrySpec> }
  export function checkEntries(spec: EntriesSpec): void
  ```
  (a forma vem de `tc96-core:.specs/features/CORE-04-architecture/spec.md`, item 3, e é a da origem, sem `scripts.build`.)
- **Asserções de `checkEntries`, mantidas:** o `src` da entrada importa seus próprios arquivos por caminho relativo e, de fora, só o que `values` e `types` aceitam; leitura pelo texto do fonte; a checagem recusa o que a regra proíbe (as recusas de fixture da origem); a entrada construída com `Bun.build` (`format: 'esm'`, `packages: 'external'`, em `.test-output/entries-*`) exporta exatamente `publicApi`, sem valor `undefined`, e importa só `bundled`; a lista pública fixa por entrada (um export novo entra na lista de propósito ou o teste falha); o alvo do `Bun.build` é o da plataforma da entrada e nenhum fonte da entrada usa API proibida para ela (B9).
- **Removida (proposed):** a asserção de que `scripts.build` usa o mesmo `--target` da entrada: o pacote não tem `build`.
- **Invariants:** cada `test/entries.test.ts` dos seis `auth-*` é uma chamada de `checkEntries` com uma spec curta; o runner e o kit leem o manifesto e os scans do mesmo código, em `@tc96/package-checks`.
- **Errors:** uma asserção quebrada falha o `bun test` do pacote com o texto de origem.

#### 7. `@tc96/test-kit` (`packages/tooling/test-kit`, onda 3)

- **Shape:** privado, `tc96` `{ family: null, kind: 'kit' }`, fonte de `tc96-core:packages/tooling/test-kit`, sem `dist/`. Entradas `./pglite` (`createPgliteDb({ schema, migrationsFolder })`), `./happy-dom` (`GlobalRegistrator.register()`, usado como `[test] preload`) e `./testing-library` (`tc96-core:.specs/features/CORE-04-architecture/spec.md`, item 4). Dependências: `@electric-sql/pglite`, `drizzle-orm`, `@happy-dom/global-registrator`, `happy-dom`, `@testing-library/*`, com as versões da seção "Versões" do item 1; `react` e `@types/react` ficam nos workspaces que renderizam.
- **Invariants:** nenhum workspace que não é tooling declara o kit fora de `devDependencies` (B7); `hooks` e `forms` sobem `document` pelo preload do kit; os pacotes sem DOM seguem sem preload e sem `happy-dom`.
- **Errors:** um `createPgliteDb` com `migrationsFolder` inválido propaga o erro do `migrate` do Drizzle.
- Os testes de `config` e `api` não usam `./pglite`: usam o banco de teste de `@tc96/database` (item 1). A entrada `./pglite` entra mesmo assim, porque `TEMPLATE.md` seção 3 põe o `@tc96/test-kit` inteiro em `packages/tooling/*`.

#### 8. Toolkit do Bun (onda 3)

- **Shape:**
  - **Sai:** `vite-plus`, `vp lint`, `vp check`, `vp dev`, `vp build`, o alias `vite` → `@voidzero-dev/vite-plus-core` no `catalog` e o `vite.config.ts` da raiz (`package.json:27-29`, `:34-37`, `:47-50`; `vite.config.ts`; `apps/admin/package.json:7-8`, `:35-36`).
  - **Scripts da raiz** (nomes e efeito; a sintaxe do filtro que exclui `packages/tooling/*` fica para as tarefas):

    | Script | Efeito |
    | --- | --- |
    | `dev`, `dev:*`, `build`, `build:*`, `start:*`, `typecheck`, `db:*` | os de hoje (`package.json:14-26`, `:30-32`) |
    | `format` | `bun fmt` |
    | `format:check` | `bun fmt --check` |
    | `lint:generate` | `bun packages/tooling/boundaries/src/cli.ts --write-lint` |
    | `test` | `bun test` em todo workspace fora de `packages/tooling/*` (proposed, a divisão da origem) |
    | `test:tooling` | `bun test` só em `packages/tooling/*`, onde roda o teste do `@tc96/boundaries` sobre o repositório real (proposed) |
    | `check` | `format:check`, `typecheck`, `test` e `test:tooling` (proposed; a ordem e a ausência de `build`, porque `test/build.test.ts` de cada app já roda o build, `AGENTS.md:21`) |
    | `lint` | removido (proposed: com o `bun lint` estável no futuro, um script `lint` o chamaria de volta; `tc96-core:AGENTS.md:130`) |

  - **`bunfig.toml [fmt]`:** aspas simples, sem ponto e vírgula, largura 120 (`vite.config.ts:9-12`), ignorando `**/*.md`, `**/*.json`, `**/*.yml`, `**/drizzle/**` e `**/routeTree.gen.ts` (`vite.config.ts:13`; os três primeiros são os de `tc96-core:bunfig.toml:9-14`). Os nomes das chaves são os do `bunfig.toml` do tc96-core.
  - **Vite original só como bundler de framework:** admin (TanStack Start com nitro) e web (Astro) usam o `vite` original, nunca o fork, chamado pelo CLI do framework ou por `vite`, sob o Bun; a api não usa Vite. Scripts do admin (proposed): `bun --bun vite dev --port 4000` e `bun --bun vite build`; `start` fica `bun .output/server/index.mjs` (`apps/admin/package.json:9`). Web (proposed): `astro dev`, `astro build` e `astro preview` rodam sob o Bun com `bun --bun`. O `catalog` da raiz passa a ter só `vite` apontando para o pacote `vite` original, e `overrides.vite: catalog:` fica para uma cópia só entre Astro e TanStack Start (proposed; a versão é a que o `bun install` resolve sem conflito de peer com `astro 7.4.4`, `@tanstack/react-start 1.169.4` e `@vitejs/plugin-react 6.1.2`). A raiz perde `vite` e `vite-plus` de `devDependencies`.
  - **Lint:** as regras que importam viram testes (item 5); o custo aceito é o oxlint com regras type-aware (`TEMPLATE.md` seção 4). A pilha `typeAware` e `typeCheck` do `vite.config.ts:26` fica sem substituto além do `tsc --noEmit`.
- **Invariants:**
  - nenhum arquivo versionado importa `vite-plus` nem cita `vp ` como comando, e nenhum `package.json` o declara;
  - `bun fmt --check` passa no repositório inteiro;
  - `bun run build:admin` e `bun run build:web` constroem, e o admin (porta 4000) e a web (porta 3000) sobem em `dev` e respondem (proposed: é o que "constroem e sobem" quer dizer; o `start` do admin responde depois do build);
  - nenhum import de `vite-plus` sobrevive em `apps/admin` ou `apps/web` (os arquivos de configuração do admin e da web não foram dados ao redator).
- **Errors:** `vite-plus`, `@voidzero-dev/*` ou um `vite.config.*` na raiz falham B12; um `[lint]` editado à mão falha B13.

#### 9. Partida rápida (onda 4)

- **Shape:**
  - **Repositório template no GitHub:** o repositório de que um projeto novo nasce, com `CHANGELOG.md`, o arquivo de versão e o comando de inicialização. O template é o próprio tc96-mono (`gblsmlo/tc96-mono`), marcado como template no GitHub pelo dono depois da onda 5 — decisão 1 abaixo.
  - **Comando de inicialização (proposed: o nome e os argumentos; o conteúdo é Decidido):** `bun packages/tooling/template/src/cli.ts init <escopo>`, com o script `template:init` na raiz, num runner novo `@tc96/template` (`packages/tooling/template`, `tc96` `{ family: null, kind: 'runner' }`; o padrão da origem, sem `scripts/`). Faz, nesta ordem (proposed):
    1. valida `<escopo>` contra `^@[a-z0-9][a-z0-9._-]*$` (proposed: a regra de escopo do npm) e que `@tc96` ainda existe;
    2. renomeia `@tc96` para `<escopo>`: o `name` de cada `package.json`, cada dependência `@tc96/…`, `tc96.forbidden`, os imports no código, os filtros `--filter '@tc96/…'`, Dockerfiles, compose, workflows, `AGENTS.md` e README (todo arquivo de texto versionado fora da lista de exceção: `.specs/adr/**`, `.specs/TEMPLATE.md`, `CHANGELOG.md`, o arquivo de versão e `bun.lock`) (proposed: a lista de exceção);
    3. roda `bun install` sem `--frozen-lockfile`, porque o `bun.lock` guarda os nomes dos workspaces (proposed);
    4. prepara os `.env`: copia `apps/api/.env.example`, `apps/admin/.env.example`, `apps/web/.env.example` e `packages/infra/database/.env.example` para o `.env` ao lado, sem sobrescrever um `.env` que já existe (`AGENTS.md:12`; a parte de não sobrescrever é proposed);
    5. sobe o banco com `docker compose up -d db` e espera ele aceitar conexão (`AGENTS.md:12`; a espera é proposed);
    6. roda as migrations com `bun run db:migrate`.
  - `BETTER_AUTH_SECRET` e as demais variáveis de `authEnv` (`AGENTS.md:17`): se o `.env.example` da api não trouxer um valor que sirva em desenvolvimento, o comando gera um segredo aleatório e o grava no `.env` (proposed; o `.env.example` não foi dado ao redator).
  - **CHANGELOG do template (`CHANGELOG.md`, raiz, proposed):** mais novo primeiro; uma seção `## <semver> — <data>` por versão; cada mudança numa linha, com uma linha `Ação no projeto:` quando o projeto precisa portar algo à mão. A primeira entrada é a versão de nascimento e registra o commit do tc96-core de que os seis pacotes e o tooling foram copiados (proposed: o pedido não diz de qual commit; o candidato é o do worktree `core-umbrella` lido para esta spec). Versão em SemVer, com o major para o que exige ação do projeto (proposed); a primeira versão `0.1.0` (proposed).
  - **Arquivo de versão (proposed):** `.tc96-template.json` na raiz, `{ "source": "<dono/repositório>", "version": "<semver>" }`; guarda a versão do template de que o projeto nasceu, não muda na inicialização, e o projeto o atualiza à mão quando absorve as entradas do CHANGELOG até aquela versão. `source` recebe o valor da lacuna acima.
  - **Check de drift (proposed: o nome; o conteúdo é Decidido, "como o `parttens:check`"):** `bun packages/tooling/template/src/cli.ts check`, com o script `template:check`: lê `version` e `source`, obtém o `CHANGELOG.md` mais novo do template e lista as entradas posteriores à versão do projeto. Sai com 0 quando o projeto está na versão mais nova, 1 quando está atrás, 2 quando o arquivo de versão ou a fonte não pode ser lido. Fica fora de `check` (proposed: não pode quebrar o gate de todo projeto a cada release do template); o leitor da fonte é injetável, para o teste não depender de rede.
- **Invariants:**
  - depois da inicialização, nenhum arquivo versionado fora da lista de exceção contém `@tc96/` (varredura);
  - a inicialização com `<escopo>` inválido, ou com `@tc96` ausente (projeto já inicializado), sai com código 1 sem alterar arquivo;
  - um `.env` já existente não é sobrescrito;
  - o arquivo de versão e a primeira entrada do CHANGELOG têm a mesma versão;
  - `bun run check` passa no projeto recém-inicializado, depois do `bun install`.
- **Errors:** escopo inválido ou projeto já inicializado → código 1, mensagem com o motivo e sem escrita; Docker indisponível ou banco que não aceita conexão → código 1 depois da renomeação, com a mensagem listando os dois comandos que faltam (`docker compose up -d db`, `bun run db:migrate`), já que a inicialização não roda duas vezes (proposed); no check de drift, o código 2 acima.

#### 10. Documentos (onda 5)

- **Shape:**
  - `AGENTS.md` do tc96-mono, em inglês como hoje, passa a: listar os workspaces e as pastas novas (`packages/auth/*`, `packages/tooling/*`); trazer a tabela de kinds e o manifesto `tc96`; trazer a árvore "Kinds and where new code goes", que cobre os nove kinds (proposed: a árvore da origem tem sete passos para cinco kinds, `tc96-core:AGENTS.md:80-88`, e a dos nove é derivada); trazer os comandos novos (`bun fmt`, `bun run format:check`, `bun run check`, `bun run test:tooling`, `bun run lint:generate`, `template:init`, `template:check`); e deixar de citar `vp`, Vite+, `vendor/`, `overrides`, `@tc96/core-auth-*`, `@tc96/core-server` e `bun run lint`. Troca a regra "não edite as colunas das tabelas de auth aqui" (`AGENTS.md:17`) pela do item 2.
  - README do tc96-mono em pt-BR (proposed: como o do tc96-core, `tc96-core:.specs/features/CORE-04-architecture/tasks.md`, decisão 5), com o layout, a partida rápida e o check de drift.
  - README de arquivo no tc96-core: diz que o repositório foi arquivado, por quê (a seção 2 do `TEMPLATE.md`, em uma frase) e aponta para o tc96-mono; o endereço depende da lacuna do item 9.
  - `.specs/ROADMAP.md` e `.specs/CORE-ARCHITECTURE.md` ficam como histórico do modelo SSOT, cada um com uma linha de cabeçalho que aponta para `TEMPLATE.md` e para a ADR-0007 — decisão 3 abaixo.
- **Invariants:** `AGENTS.md` não cita caminho nem comando que deixou de existir; um agent novo, só com o `AGENTS.md`, coloca um código de exemplo de cada um dos nove kinds no lugar certo.
- **Errors:** não há erro de consumidor; a falha é o teste de mesa (AC-12).

### Critérios de aceitação

Cada onda passa por `bun run check` verde e por revisão antes da seguinte (proposed; `TEMPLATE.md` seção 7 chama a ordem de proposta). Os critérios vêm da coluna "Pronto quando" e das invariantes.

- AC-1 (onda 1; "`bun run check` verde sem `vendor/`"): sem `vendor/tc96-core`, sem `file:`, sem os seis `overrides` e sem `@tc96/core-server`, `bun install --frozen-lockfile` fecha e `bun run check` termina com código zero; nenhum arquivo versionado fora de `.specs/**` cita `@tc96/core-auth-*`, `@tc96/core-server` nem `vendor/tc96-core`.
- AC-2 (os seis workspaces; item 1): os seis existem com nome, `exports` para `./src/**`, `tc96` e as listas públicas de `actions` do item 1, sem `build`, `files` nem `dist/`; todo `test/*.test.ts` da origem, menos `pack.test.ts`, existe no destino; a api importa `@tc96/auth-config` e `@tc96/auth-api` direto.
- AC-3 (T48): `@tc96/auth-hooks` declara só o que importa, e uma dependência de `packages/auth/*` declarada sem uso faz o runner falhar (fixture de B14).
- AC-4 (T49): nenhum client nem a web declara `@tc96/auth-config`; `authClientEnv` sai por uma entrada isomórfica de `@tc96/auth-schemas`, e as listas de `entries` foram atualizadas.
- AC-5 (onda 2; "`db:generate` responde 'No schema changes'"): `db:generate` responde `No schema changes` e `drizzle/` não muda; `test/drift.test.ts`, `test/tenancy.test.ts` e `db:seed` passam; `@tc96/database` não depende de nenhum `auth-*`; `@tc96/auth-schemas` não tem `./tables` nem importa `drizzle-orm`.
- AC-6 (manifesto; item 4): o teste do runner falha para um workspace sem `tc96.kind`, com kind fora dos nove valores, sem `family` explícito, e para um `contract`, `sdk` ou `client` com uma entrada de `exports` sem `platform` (e o inverso); com os manifestos reais, passa. Prova por fixture.
- AC-7 (onda 3; "uma violação de cada regra faz o gate falhar"): para cada regra B1 a B9, B11 a B14 e as quatro sem número (item 5) existe uma fixture com uma violação que faz o teste do runner falhar, incluindo as três regras que o `vite.config.ts` da raiz impunha (infra importando domínio, infra importando `sdk`, qualquer um importando um `app`); o repositório real passa; `bunfig.toml [lint]` é igual ao que `--write-lint` escreve e falha editado à mão.
- AC-8 (kits; itens 6 e 7): os seis `entries.test.ts` são chamadas de `checkEntries`; `@tc96/test-kit` tem as três entradas e um teste próprio que aplica migrations em PGlite e responde a uma consulta (proposed); `hooks` e `forms` sobem `document` pelo preload do kit; os pacotes sem DOM não.
- AC-9 (toolkit Bun; item 8): nenhum arquivo versionado importa ou declara `vite-plus`, `vp` nem `@voidzero-dev/*`, e a raiz não tem `vite.config.*`; `bun fmt --check`, `bun run typecheck`, `bun run test` e `bun run test:tooling` passam; `bun run check` é o gate e roda os quatro; `bun run build:admin` e `bun run build:web` constroem no `vite` original, e o admin e a web sobem (item 8).
- AC-10 (onda 4; inicialização; item 9): num clone limpo, o comando de inicialização com um escopo válido deixa o repositório sem `@tc96/` fora da lista de exceção, com os quatro `.env`, o banco no ar e as migrations aplicadas; com escopo inválido ou repositório já inicializado, sai com 1 sem escrita; com um `.env` existente, não o sobrescreve.
- AC-11 (CHANGELOG, versão e drift; item 9): o repositório tem `CHANGELOG.md` com a primeira entrada, o arquivo de versão com a mesma versão, e o check de drift: versão igual → código 0, atrás → código 1 com as entradas posteriores listadas, arquivo ilegível → código 2 (fixture com leitor injetado); o repositório está marcado como template no GitHub (o dono liga a opção depois da onda 5; decisão 1).
- AC-12 (onda 4; "um SaaS novo autenticando por e-mail em menos de uma hora"): a partir do `git clone` do template, em uma máquina com Docker e Bun, uma pessoa ou um agent novo, seguindo só o README, chega a um cadastro e a um login por e-mail concluídos na web local em menos de uma hora, medida do clone ao primeiro login (proposed: o ponto de início, o de fim e quem mede; o dono confere).
- AC-13 (onda 5; "teste de mesa com um agent novo"): um agent novo, só com o `AGENTS.md`, coloca um código de exemplo de cada um dos nove kinds no lugar certo; `AGENTS.md` não cita caminho nem comando removido; o README tem o layout e a partida rápida; o README de arquivo do tc96-core aponta para o template (proposed: o teste de mesa leva um exemplo por kind e acerta os nove).

### O que já existe

- Scripts da raiz: `dev`, `build`, `start:*` por `bun run --filter`, `lint` é `vp lint`, `format` é `vp check --fix`, `check` é `bun run lint && vp check && bun run typecheck && bun run test`; `workspaces` lista `apps/*`, `packages/config`, `packages/core/*`, `packages/infra/*`, `packages/ui` e `packages/utils`; `packageManager` `bun@1.4.4`; `catalog` com `vite` e `vite-plus`; `overrides` com `vite` e os seis `@tc96/core-auth-*` — `package.json:4`, `:5-12`, `:13-33`, `:34-37`, `:38-46`, `:47-50`
- `vite.config.ts` da raiz: `fmt` (aspas simples, sem ponto e vírgula, largura 120, ignores), `lint` com `ignorePatterns`, a regra `vite-plus/prefer-vite-plus-imports`, `typeAware` e `typeCheck`, e quatro overrides de `no-restricted-imports` (core, ui e utils, infra) — `vite.config.ts:3-6`, `:9-14`, `:15-26`, `:28-66`
- `@tc96/api`: dependência `file:` da fachada, `dev` com `bun --watch`, `build` com `bun build --target bun` — `apps/api/package.json:10-11`, `:18`
- `@tc96/web`: três dependências `file:` de auth e `zod`; scripts `astro dev`, `astro build`, `astro preview` — `apps/web/package.json:7-10`, `:17-19`, `:28`
- `@tc96/admin`: `dev` é `vp dev --port 4000`, `build` é `vp build`, `start` é `bun .output/server/index.mjs`; `vite` e `vite-plus` em `devDependencies` — `apps/admin/package.json:7-9`, `:35-36`
- Padrão do pacote interno com fonte e sem build: `exports` para `./src/*.ts`, `version` `0.0.0`, `private`, scripts `typecheck` e `test`, versões exatas — `packages/core/users/package.json:2-24`
- Auth hoje: o `auth.ts` de `@tc96/database` chama `authSchema({ users })` e desestrutura as seis tabelas; `@tc96/database` depende de `@tc96/core-auth-schemas` por `file:`; exports `.`, `./schemas`, `./seeds`, `./tenancy`, `./testing` — `packages/infra/database/src/schemas/auth.ts:1`, `:9`; `packages/infra/database/package.json:6-12`, `:21`
- Os sete tarballs, o `overrides` e a exigência de Bun ≥ 1.4.4 — `vendor/tc96-core/README.md:5-13`, `:19-21`
- Texto de `AGENTS.md` que muda: toolchain Vite+, `.env`, auth, tarballs, `vp`, guardrails de infra, comandos de teste e PR — `AGENTS.md:3`, `:12`, `:17-18`, `:20`, `:23`, `:36`, `:39`, `:44`, `:48`, `:56-57`
- Fonte da família de auth, matriz, manifesto, regras 1 a 7, direção da família e plataformas no tc96-core — `tc96-core:AGENTS.md:9-16`, `:42-48`, `:50-60`, `:62-78`, `:113`
- `authSchema`: seis `pgTable` com índices nomeados, `id` por identity, o tipo `AuthSchema` — `tc96-core:packages/auth/schemas/src/tables/auth-tables.ts:13`, `:22-62`, `:64-65`
- `actions`: `exports` com `types` e `default` para `.` e `./server`, `tc96` com as duas plataformas, dependência só em `@tc96/core-auth-schemas`, `better-auth` só em `devDependencies` — `tc96-core:packages/auth/actions/package.json:20-37`, `:44-53`
- `@tc96/boundaries` e `@tc96/package-checks`: o que cada um faz hoje — `tc96-core:packages/tooling/boundaries/README.md:3-12`; `tc96-core:packages/tooling/package-checks/README.md:3-15`
- T48 e T49 abertas — `tc96-core:.specs/features/CORE-04-architecture/tasks.md:207`, `:209`
- Não foram dados ao redator, e por isso nenhum fato deles entra aqui: os `Dockerfile`, o `docker-compose.yml`, `.github/workflows/check.yml` (só o que `AGENTS.md:44` diz dele), os `.env.example`, o `astro.config` da web, a configuração do Vite do admin, `@tc96/ui`, `@tc96/utils`, `README.md` do tc96-mono e o `auth-columns` do tc96-core.

### Decisões de fronteira

- A família de auth entra como fonte em `packages/auth/*`, com `exports` para `./src/*.ts`, sem build e sem `dist/` — o mesmo padrão dos outros pacotes internos, e o que torna o repositório do projeto dono do código → ADR-0007.
- As tabelas de auth viram concretas em `@tc96/database` e acaba a fábrica `authSchema({ users })` — substitui a ADR-0002 e desfaz a exceção "infra importa um pacote de auth" → ADR-0007.
- A fachada `@tc96/core-server` sai e a api importa `@tc96/auth-config` e `@tc96/auth-api` direto — substitui a ADR-0005 → ADR-0007.
- Taxonomia unificada de nove kinds, com `core` renomeado para `contract` — evita colidir com a pasta `packages/core` (domínio) → ADR-0007 (refina a 0006).
- Bun como runtime e toolkit, Vite+ fora, Vite original só como bundler de framework — estende a ADR-0004 ao template → ADR-0008.
- As regras que importam viram testes do runner, e as do `vite.config.ts` da raiz migram para ele — ADR-0004 estendida pela ADR-0008.
- B12 deixa o `vite` original passar em `catalog` e `overrides` e recusa só o Vite+ — admin e web precisam do `vite` (proposed) → ADR-0008 (confirmar).
- `@tc96/template` como runner de inicialização e check de drift, com CHANGELOG e arquivo de versão por projeto — é o contrato entre o template e todo projeto que nasce dele, e vale além desta feature (proposed) → ADR.
- A matriz é lista fechada de "Pode importar" e `family` é uma por pasta de domínio — fecha o que a tabela da seção 5 deixa aberto (proposed) → ADR-0007 (refina a 0006).
- A T48 e a T49 da CORE-04 ficam com esta feature, e o resto da fase 6 fica no tc96-core arquivado — o pedido nomeia só essas duas.
- Base da absorção: a pilha `feat/core-auth-adoption` → `feat/core-auth-web` → `feat/core-umbrella-adoption` → `feat/template` (`TEMPLATE.md` seção 3).
- `./env` de `@tc96/auth-schemas` como casa de `authClientEnv` — a forma que a T49 propõe (proposed).
- `AuthSchema` tipado por `import type` de `@tc96/database` dentro de `auth-config` — sdk pode importar infra pela matriz (proposed).
- O pin `bun@1.4.4` fica — nada pede descer (proposed).

### Alternativas consideradas

| Alternativa | Por que perdeu |
| --- | --- |
| Manter o tc96-core como fonte única publicada no npm, com o tc96-mono como consumidor | A maioria das ideias morre e as que vingam divergem de qualquer jeito (o lemind já divergiu); o SSOT ainda não tinha consumidor real e já custava sete pacotes em lockstep, pack tests, tarballs vendorizados, `overrides`, escopo npm e token; com agents, portar uma melhoria entre cópias ficou barato; o número de produtos daqui a 12 meses é desconhecido, então vale a opção mais barata de reverter, com o gatilho da seção 6 do `TEMPLATE.md` (ADR-0007) |
| Diluir o auth nas camadas do app (formulários em `apps/web/features`, `createAuth` na composição da api) | O mais simples para um produto isolado, mas refaz a CORE-03, perde o caminho de volta ao SSOT (seção 6 do `TEMPLATE.md`) e espalha o domínio "do banco ao formulário" |

### Transversais

- **Segurança e privacidade:** o wrapper de auth é fino e o código sensível é o Better Auth, que chega como dependência npm em qualquer modelo (`TEMPLATE.md` seção 2); `createAuth`, `authPlugin` e a lógica endurecida de `proxyAuthRequest` mudam de lugar, não de comportamento. A inicialização recebe o escopo como entrada: ela o valida antes de escrever em `package.json` e em arquivos de código (proposed) e não imprime o segredo gerado. `.env` continua ignorado e `db:seed` continua recusando `NODE_ENV=production` (`AGENTS.md:13`, `:29`). Sai a dependência de um token e de um escopo npm.
- **Migração e rollout:** as ondas entram na pilha de branches da seção 3 do `TEMPLATE.md`, em ordem 1 → 5 (proposed; a 3 usa os pacotes e as tabelas das ondas 1 e 2, e a 4 renomeia os manifestos e as regras da 3). A onda 3 troca o próprio gate (`check`), então nenhuma tarefa da onda 4 começa antes de `bun run check` verde sob o toolkit novo (proposed). A DDL idêntica (AC-5) deixa um banco já migrado pela fábrica sem migration nova. O lemind e o tc96-core não mudam, fora o README de arquivo deste. Reverter uma onda é reverter o commit dela, e o `bun.lock` volta junto (proposed).

### Lacunas abertas


### Fora deste arquivo

| Pertence a | O quê |
| --- | --- |
| a lista de tarefas (`doc-tasks`, `features/TPL-01-template/tasks.md`) | a ordem dos passos, os arquivos, a sintaxe dos filtros e dos comandos, a divisão por onda |
| as ADRs (`doc-adr`) | ADR-0007 (template no lugar do SSOT) e ADR-0008 (Bun como runtime e toolkit do template), e a ADR do contrato template ↔ projeto, se o dono a aceitar |
| a CORE-04 e a CORE-02 do tc96-core | T45, T46, T47, T50, T51, T52, e o consumer check, que ficam com o repositório arquivado |

### Decisões do planejador sobre as lacunas do redator (2026-11-14, Proposta)

1. **Repositório template:** o próprio tc96-mono (`gblsmlo/tc96-mono`), com a visibilidade de hoje. O dono liga a opção "Template repository" no GitHub depois da onda 5. Esse é o endereço que vai no arquivo de versão, no check de drift e no README de arquivo do tc96-core.
2. **Kind de `@tc96/ui` e `@tc96/utils`:** um nono kind, `ui`. É a biblioteca de apresentação COSS, que o consumidor possui como fonte (a `@tc96/ui` com plataforma `browser`, a `@tc96/utils` com `isomorphic`). Um `ui` importa só outro `ui` abaixo e bibliotecas de terceiros, e só `app` o importa. Os `client` continuam sem importar `ui`: `forms` recebe a UI por injeção, com `tc96.forbidden`.
3. **`ROADMAP.md` e `CORE-ARCHITECTURE.md`:** ficam como histórico do modelo SSOT. Na onda 5, cada um ganha uma linha de cabeçalho que aponta para `TEMPLATE.md` e para a ADR-0007. Um roadmap novo do template só entra quando houver fase nova para planejar.
