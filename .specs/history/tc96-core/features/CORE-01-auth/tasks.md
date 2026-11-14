---
source: .specs/features/CORE-01-auth/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
status: Draft
next: CORE-03
---

### Phase 1 · Setup

- [x] T1 [—] Criar o `package.json` raiz do tc96-core (`name: tc96-core`, `private`, `packageManager: bun@1.3.14`, `workspaces: ["packages/config", "packages/auth/*"]`, scripts `typecheck`, `test`, `lint` = `vp lint`, `format` = `vp check --fix`, `check` = `bun run lint && vp check && bun run typecheck && bun run test`), o `bunfig.toml` com `linker = "hoisted"` e o `.gitignore` — `package.json`, `bunfig.toml`, `.gitignore` (raiz) (feito em 2026-11-07, commit `4bb8345` em `feat/core-auth-foundation`)
  - Depends on: none
  - Done when: o `package.json` declara os workspaces e os scripts listados; `bunfig.toml` tem `linker = "hoisted"`; `.gitignore` ignora `node_modules`, `dist`, `.test-output` e `.env*`, exceto `.env.example` e `.env.test`. [GAP: versão do Bun padrão da fábrica (1.3.14 até decidir) — decides: dono]

- [x] T2 [—] Copiar `packages/config` (`@tc96/config`, `tsconfig.base.json`) do tc96-mono e criar o `vite.config.ts` com fmt e lint como o do tc96-mono, mais as regras de direção da família (`packages/auth/schemas` não importa pacote da família; `config` só `schemas`; `api` só `config` e `schemas`; `actions` só `schemas`; `hooks` só `actions` e `schemas`; `forms` só `hooks`, `actions` e `schemas`; `packages/**` nunca importa `scripts/**`) — `packages/config`, `vite.config.ts` (feito em 2026-11-07, commit `4bb8345` em `feat/core-auth-foundation`)
  - Depends on: T1 (proposed)
  - Done when: `bun run lint` passa e `vite.config.ts` contém as regras de direção listadas e a de `scripts/**`.

- [x] T3 [—] Copiar `.github/workflows/check.yml` do tc96-mono, com a versão do Bun lida de `package.json`, `bun install --frozen-lockfile` e `bun run check` — `.github/workflows/check.yml` (feito em 2026-11-07, commit `4bb8345` em `feat/core-auth-foundation`)
  - Depends on: T1 (proposed)
  - Done when: o workflow usa `bun-version-file: package.json`, instala com `bun install --frozen-lockfile` e roda `bun run check`.

- [x] T4 [AC-8] Escrever o `AGENTS.md` (inglês, no formato dos consumidores) e o `README.md` (português, como o do tc96-mono) da raiz do tc96-core — `AGENTS.md`, `README.md` (feito em 2026-11-07, commit `4bb8345` em `feat/core-auth-foundation`)
  - Depends on: T1 (proposed)
  - Done when: `AGENTS.md` traz o que o repo é, o layout, como testar, os guardrails e o release; `README.md` traz o papel de fonte única, os pacotes e como um consumidor adota.

- [x] T5 [—] Criar o skeleton de `packages/auth/schemas`: `package.json` (`name: @tc96/core-auth-schemas`, `version 0.1.0`, `type: module`, `license: MIT`, `files: ["dist", "README.md"]`, `sideEffects: false`, `exports` só `./tables` e `./validators` com `types` e `default`, sem `"."`, `peerDependencies` `drizzle-orm ^0.45.4` e `zod ^4.6.7`, devDependencies pinadas e `@tc96/config workspace:*`), `tsconfig.json`, `tsconfig.build.json`, `src/tables/index.ts` e `src/validators/index.ts` vazios e `test/entries.test.ts` — `packages/auth/schemas/` (feito em 2026-11-07, commit `4bb8345` em `feat/core-auth-foundation`)
  - Depends on: T1, T2 (proposed)
  - Done when: `bun install` resolve o workspace; o manifesto tem os `exports` e os `peerDependencies` listados e nada mais em `exports`.

### Phase 2 · Foundation (AC-2)

Feito em 2026-11-07 (agente de build com `opus`/`high`, skills `bun-test-build` e `drizzle-review`; `backend-review`: approve, com cinco correções aplicadas). Além do previsto: `test/tables/parity.test.ts` com o snapshot `0003` do tc96-mono vendorizado (diff vazio), `test/tables/migrations.test.ts` (PGlite real: cascade, `set null`, defaults), `test/tables/user-columns.test.ts`, e o guard de bundle em `test/entries.test.ts` (barrels com `export *`, ver spec item 5).

- [x] T6 [P] [AC-2] Escrever os construtores de colunas (`timestamps`, `userColumns`, `sessionColumns`, `accountColumns`, `verificationColumns`, `organizationColumns`, `memberColumns`, `invitationColumns`, tipos `UsersTable` e `OrganizationsTable`) e a fábrica `authSchema({ users })` com as seis tabelas, colunas, defaults, FKs (`cascade` e `set null`), índices e nomes de índice do tc96-mono, com o teste de chaves e de nomes — `packages/auth/schemas/src/tables/auth-columns.ts`, `packages/auth/schemas/src/tables/auth-tables.ts`, `packages/auth/schemas/src/tables/index.ts`, `packages/auth/schemas/test/tables/auth-tables.test.ts`
  - Depends on: T5
  - Done when: `authSchema({ users })` devolve exatamente `organizations`, `sessions`, `accounts`, `verifications`, `members` e `invitations`, com os sete nomes de índice `sessions_user_id_idx`, `accounts_user_id_idx`, `verifications_identifier_idx`, `members_organization_id_idx`, `members_user_id_idx`, `invitations_organization_id_idx` e `invitations_email_idx`; `test/tables/auth-tables.test.ts` passa.

- [x] T7 [P] [AC-2] Escrever os validadores zod (`MIN_PASSWORD_LENGTH = 8`, `MAX_PASSWORD_LENGTH = 128`, `emailSchema`, `nameSchema`, `requiredPasswordSchema`, `passwordSchema`, `signInInput`, `signUpInput`, tipos `SignInInput` e `SignUpInput`, e os validadores de campo `validateEmail`, `validateName`, `validateRequiredPassword`, `validatePassword`) com as mensagens pt-BR da web, em `credentials.ts` reexportado por `index.ts`, com teste de cada mensagem, do trim e dos limites 8 e 128 — `packages/auth/schemas/src/validators/credentials.ts`, `packages/auth/schemas/src/validators/index.ts`, `packages/auth/schemas/test/validators.test.ts`
  - Depends on: T5
  - Done when: `test/validators.test.ts` passa; cada `validateX` devolve a primeira mensagem do schema correspondente ou `undefined`; `emailSchema` e `nameSchema` aplicam trim antes de validar; `passwordSchema` aceita de 8 a 128 caracteres e recusa com `A senha precisa ter ao menos 8 caracteres.` e `A senha pode ter no máximo 128 caracteres.`; `signInInput` exige senha não vazia, sem limite de tamanho.

- [x] T8 [AC-2] Montar a fixture de migrations e de drift: `test/schema.ts` (tabela `users` idêntica à do tc96-mono, com `...authSchema({ users })`), `test/drizzle.config.ts` (dialeto `postgresql`), `test/drizzle/` gerado a partir de `test/schema.ts` e commitado, `test/db.ts` (`createTestDb()` em PGlite com migrate) e `test/drift.test.ts` — `packages/auth/schemas/test/schema.ts`, `packages/auth/schemas/test/drizzle.config.ts`, `packages/auth/schemas/test/drizzle/`, `packages/auth/schemas/test/db.ts`, `packages/auth/schemas/test/drift.test.ts`
  - Depends on: T6
  - Done when: `test/drift.test.ts` passa com diff vazio contra `test/drizzle`; `createTestDb()` devolve um PGlite já migrado.

- [x] T9 [AC-2] Fechar a checagem estática de pureza em `test/entries.test.ts`: `src/tables/**` importa só `drizzle-orm` e `drizzle-orm/pg-core`, `src/validators/**` importa só `zod`, e nenhum dos dois importa pacote da família — `packages/auth/schemas/test/entries.test.ts`
  - Depends on: T6, T7
  - Done when: `test/entries.test.ts` passa com os arquivos atuais e recusa um import fora do permitido.

### Phase 3 · AC-1 (config)

Feito em 2026-11-07 (agente de build `opus`/`high`, skills `bun-workspace` e `bun-test-build`; `backend-review`: approve, três correções Low aplicadas mais a prova do passthrough de `organization`). Decisão registrada na spec (item 5): o `check` da raiz constrói antes, porque o `exports` da `schemas` aponta para `dist/`. 18 testes no pacote; o setup de auth em PGlite leva mais de 5 s e tem timeout de 30 s.

- [x] T10 [AC-1] Montar o manifesto e a fixture de `packages/auth/config`: `package.json` (`exports` `"."` para `dist/index.{js,d.ts}`, `peerDependencies` `better-auth ^1.7.14`, `drizzle-orm ^0.45.4` e `zod ^4.6.7`, `dependencies` `@tc96/core-auth-schemas: workspace:*`, devDependencies `better-auth 1.7.14` e as de `schemas`), `tsconfig.json`, `tsconfig.build.json`, `test/schema.ts` (`users` mais `authSchema` de `@tc96/core-auth-schemas/tables`), `test/drizzle/` gerado a partir dele e `test/db.ts` (`createTestDb()` em PGlite migrado) — `packages/auth/config/package.json`, `packages/auth/config/tsconfig.json`, `packages/auth/config/tsconfig.build.json`, `packages/auth/config/test/schema.ts`, `packages/auth/config/test/drizzle/`, `packages/auth/config/test/db.ts`
  - Depends on: T9
  - Done when: `createTestDb()` devolve um PGlite migrado sobre `test/drizzle`, e `@tc96/core-auth-schemas` resolve pelo workspace.

- [x] T11 [AC-1] Criar `createAuth(db, options)` com e-mail e senha (`emailAndPassword`), `drizzleAdapter` com `usePlural` e `generateId: 'serial'`, plugin organization sempre ligado, e os tipos `AuthOptions`, `Auth` e `AuthSession`, com os testes de cadastro, login, senha errada e sem cookie — `packages/auth/config/src/create-auth.ts`, `packages/auth/config/src/index.ts`, `packages/auth/config/test/auth.test.ts`
  - Depends on: T10
  - Done when: em PGlite sem Postgres, o cadastro grava `users` e `accounts` com hash (`providerId: 'credential'`, senha nunca em claro), `user.id === '1'` e `row.id === 1`; o login responde 200 com cookie `HttpOnly` e `getSession` lê esse cookie; senha errada responde 401; sem cookie `getSession` é `null`. [GAP: `organization` sempre ligado na 0.1.0; um consumidor sem multi-tenant precisa de `organization: false`, o que muda o tipo `Auth` — entra na 0.2.0? — decides: dono]

- [x] T12 [AC-1] Provar a organização com ids inteiros: `createOrganization` e `setActiveOrganization` gravam `organizations`, `members` com `role: 'owner'` e `sessions.activeOrganizationId` como número, convertido com `Number()` pela função de core — `packages/auth/config/test/auth.test.ts`
  - Depends on: T11 (mesmo arquivo de teste, proposed)
  - Done when: o teste de organização passa e o `activeOrganizationId` lido da sessão é número.

- [x] T13 [AC-1] Ajustar o cookie de sessão por `cookieDomain`: `advanced.crossSubDomainCookies` só quando `cookieDomain` é dado; em `http` o cookie é host-only, sem `Domain=` e sem `Secure`; em `https` com `cookieDomain`, `__Secure-better-auth.session_token` com `Domain=<cookieDomain>`, `Secure`, `HttpOnly` e `SameSite=Lax` — `packages/auth/config/src/create-auth.ts`, `packages/auth/config/test/auth.test.ts`
  - Depends on: T11 (mesmo arquivo de teste, proposed)
  - Done when: os dois testes de cookie passam, o de host-only em `http` e o de `__Secure-` com `Domain=` em `https`.

- [x] T14 [AC-1] Criar `authEnv` (`BETTER_AUTH_SECRET: z.string().min(32)`, `BETTER_AUTH_URL: z.url()`, `WEB_URL: z.url()`) e `authClientEnv` (`PUBLIC_API_URL: z.url()`, `PUBLIC_ADMIN_URL: z.url()`) em `auth-env.ts`, reexportados por `index.ts`, com o teste de env — `packages/auth/config/src/auth-env.ts`, `packages/auth/config/src/index.ts`, `packages/auth/config/test/env.test.ts`
  - Depends on: T10
  - Done when: `test/env.test.ts` passa e recusa segredo com menos de 32 caracteres e URL inválida; com o pacote completo, `bun run check` do tc96-core passa.

### Phase 4 · AC-3 (api)

Feito em 2026-11-07 (agente de build `opus`/`high`, skills `bun-workspace`, `elysia-build`, `elysia-schema`, `bun-test-build`; `backend-review`: request changes → aplicado: peer `zod ^4.6.7` na `api`, renúncia ao `WWW-Authenticate` no 401 (HTTP-STATUS-10) documentada e fixada por teste, teste da ressalva de `prefix`). 12 testes no pacote.

- [x] T15 [AC-3] Criar o manifesto de `packages/auth/api` (`exports` `"."`, `peerDependencies` `elysia ^1.4.30` e `better-auth ^1.7.14`, `dependencies` `@tc96/core-auth-config: workspace:*` só para o tipo `Auth`, devDependencies listadas), `tsconfig.json`, `tsconfig.build.json` e o `authPlugin(auth)` com o handler de `/api/auth/*` (`parse: 'none'`, `detail.hide`) em `auth-plugin.ts`, reexportado por `index.ts`, com os testes de cadastro, login e senha errada em `test/auth-plugin.test.ts` sobre PGlite — `packages/auth/api/package.json`, `packages/auth/api/tsconfig.json`, `packages/auth/api/tsconfig.build.json`, `packages/auth/api/src/auth-plugin.ts`, `packages/auth/api/src/index.ts`, `packages/auth/api/test/auth-plugin.test.ts`
  - Depends on: T14
  - Done when: `POST /api/auth/sign-up/email` responde 200 com cookie `better-auth.session_token` `HttpOnly`; `POST /api/auth/sign-in/email` responde 200; senha errada responde 401; o plugin, usado duas vezes, monta um só (`name: 'better-auth'`).

- [x] T16 [AC-3] Criar a macro `auth` (`{ auth: true }`): com sessão válida recebe `user` e `session`; sem ela responde 401 `application/problem+json` com `{ type: 'about:blank', title: 'Unauthorized', status: 401 }` sem chamar o handler; `PROBLEM_CONTENT_TYPE`, `unauthorizedProblem` e `unauthorizedProblemSchema` (zod) exportados de `unauthorized-problem.ts`; testes de `GET /private` e de `GET /nope` — `packages/auth/api/src/unauthorized-problem.ts`, `packages/auth/api/src/auth-plugin.ts`, `packages/auth/api/test/auth-plugin.test.ts`
  - Depends on: T15
  - Done when: `GET /private` com cookie responde 200 com `user.id` string e `session`; sem cookie responde 401 `application/problem+json`; `GET /nope` responde 404 do app, não do Better Auth.

### Phase 5 · AC-4 (build e pack)

Feito em 2026-11-07 (agente de build `opus`/`high`, skills `bun-workspace` e `bun-test-build`; `backend-review`: request changes → aplicado: texto do lockfile, nota "nunca `--parallel`", ranges de peers fixados). `pack:check` com 8 testes por pacote; o `bun pm pack` reescreve `workspace:*` e `catalog:` a partir do `bun.lock`; os fatos de release (tarball no publish, regenerar o lock após o bump) estão na spec, item 5.

- [x] T17 [AC-4] Gerar o `dist/` dos três pacotes: script `build` em cada um (`bun build` com um bundle por entrada, `--outdir dist --target node --format esm --packages external`, mais `tsc -p tsconfig.build.json --emitDeclarationOnly`) e o script raiz `build` — `packages/auth/schemas/package.json`, `packages/auth/config/package.json`, `packages/auth/api/package.json`, `package.json` (raiz)
  - Depends on: T16
  - Done when: `bun run build` gera `dist/` com ESM e `.d.ts` nos três pacotes; `exports` de `schemas` são `./tables` e `./validators`, e de `config` e `api` são `.`; nenhum arquivo de `dist/` tem import relativo.

- [x] T18 [AC-4] Provar o tarball, os exports e os peers com `test/pack.test.ts` em cada pacote: `bun pm pack --dry-run` lista só `dist/**`, `package.json` e `README.md`, `workspace:*` aparece como a versão resolvida, e os peers batem com AC-4; o script raiz `pack:check` roda os três — `packages/auth/schemas/test/pack.test.ts`, `packages/auth/config/test/pack.test.ts`, `packages/auth/api/test/pack.test.ts`, `package.json` (raiz)
  - Depends on: T17
  - Done when: `bun run pack:check` passa; nenhum tarball lista arquivo fora de `dist/**`, `package.json` e `README.md`.

### Phase 6 · AC-5 (release 0.1.0)

T19 a T21 feitas em 2026-11-07 (agente de build `opus`/`high`, skills `bun-workspace`, `gh-cli`, `bun-test-build`; `backend-review`: request changes → aplicado: recusa de pré-release, argumentos desconhecidos recusados, `--target` no SHA verificado, sonda `gh release view` e `gh auth status`, `--verify-tag` no `release-check.yml` e antes do `check` no `publish.yml`, `persist-credentials: false`, `npm view --registry`, `./scripts` no filtro). `scripts/release.ts` com 33 testes sem rede; `publish.yml` publica o tarball do `bun pm pack` com provenance. T22 aguarda o dono.

- [x] T19 [P] [AC-5] Portar `scripts/release.ts` de `tc96-parttens/scripts/release.ts`: exige a mesma versão em todos os `packages/auth/*/package.json` e no `bun.lock` (o `bun pm pack` lê a versão do irmão no lockfile; `bun install` não atualiza a versão de um workspace no lock, só `rm bun.lock && bun install`, Fato da Fase 5), `main` limpo e igual a `origin/main`, sem a tag `core-auth-vX.Y.Z` e sem a versão no npm; `--dry-run` imprime `gh release create core-auth-vX.Y.Z --target main --generate-notes --latest --title core-auth-vX.Y.Z` sem executar; criar os scripts raiz `release` (`bun scripts/release.ts`) e `release:check` (`bun run check && bun run pack:check`) — `scripts/release.ts`, `scripts/release.test.ts`, `package.json` (raiz)
  - Depends on: T18
  - Done when: `scripts/release.test.ts` passa e recusa versões diferentes entre pacotes e um `bun.lock` que não reflete a versão; `bun run release -- --dry-run` imprime o `gh release create` sem executá-lo; `bun run release:check` passa.

- [x] T20 [P] [AC-5] Escrever `.github/workflows/publish.yml` (adaptado de `tc96-parttens/.github/workflows/publish.yml`): dispara em `release: published` com tag `core-auth-v*`, faz checkout da tag, confere que está em `main`, roda `bun install --frozen-lockfile`, `typecheck`, `test` e `build`, confere `packages/auth/*/package.json#version` contra o sufixo da tag e, para `schemas`, `config` e `api` nessa ordem, roda `bun pm pack` e `npm publish <tarball>.tgz` (nunca `npm publish` no diretório: ele não reescreve `workspace:*` nem `catalog:`, Fato da Fase 5), nessa ordem, com `--access public --provenance --tag latest` — `.github/workflows/publish.yml`
  - Depends on: T18
  - Done when: as etapas estão nessa ordem, o `npm publish` recebe o tarball do `bun pm pack` e só ocorre depois das conferências de `main` e de tag × versão; `publishConfig.access: public` e `repository` entram nos três manifestos nesta tarefa (provenance exige `repository.url` igual ao repo do workflow).

- [x] T21 [P] [AC-5] Portar a skill `npm-release` de `tc96-parttens/.claude/skills/npm-release/SKILL.md` para o fluxo humano dos pacotes da família, com a tag `core-auth-vX.Y.Z` — `.claude/skills/npm-release/SKILL.md`
  - Depends on: T18
  - Done when: a skill descreve o fluxo humano de publicação da família, com os comandos `release:check` e `release` e a tag `core-auth-vX.Y.Z`.

- [ ] T22 [AC-5] Publicar a versão `0.1.0` da família: criar a GitHub release com a tag `core-auth-v0.1.0` em `main`, depois de `bun run check` verde no CI, e acompanhar o `publish.yml` até o `npm publish` com provenance — release `core-auth-v0.1.0` do repo tc96-core
  - Depends on: T3, T19, T20, T21
  - Pré-requisitos do dono: Fases 2 a 6 commitadas e em `main` no remoto (`origin/main`); `NPM_TOKEN` em `secrets` do repo (a primeira publicação de um pacote não pode usar trusted publisher) e o escopo `@tc96` aceitando os três pacotes públicos; go-ahead no fluxo da skill `npm-release`.
  - Done when: `npm view` responde `0.1.0` para `@tc96/core-auth-schemas`, `@tc96/core-auth-config` e `@tc96/core-auth-api`. [GAP: os repos são públicos, e o escopo `@tc96` no npm aceita seis pacotes públicos sob o nome `@tc96/core-auth-<responsabilidade>`? — decides: dono]

### Phase 7 · AC-6, AC-7 e AC-8 (adoção no tc96-mono, um PR)

Feito em 2026-11-07 no tc96-mono, branch `feat/core-auth-adoption` (commits `0b661ff` vendor e `d526e0e` adoção): instalação simulada com os tarballs do `bun pm pack` em `vendor/tc96-core/` (`file:` + `overrides` na raiz, porque o registro npm ainda não existe); `db:generate` sem mudanças; `apps/api/test/auth.test.ts` intacto e verde; `bun run check` verde em 9 pacotes. Quando o npm existir, os `file:` e os `overrides` viram as versões publicadas.

- [x] T23 [AC-6] Trocar `schemas/auth.ts` por `authSchema({ users })` de `@tc96/core-auth-schemas/tables`, mantendo os nomes exportados (`organizations`, `sessions`, `accounts`, `verifications`, `members`, `invitations`), e adicionar `@tc96/core-auth-schemas@0.1.0` a `@tc96/database` com `bun.lock` atualizado — `tc96-mono/packages/infra/database/package.json`, `tc96-mono/packages/infra/database/src/schemas/auth.ts`, `tc96-mono/bun.lock`
  - Depends on: T22
  - Done when: `bun run db:generate` não escreve migration, e `test/drift.test.ts` e `test/tenancy.test.ts` do `@tc96/database` passam.

- [x] T24 [AC-7] Ligar a api do tc96-mono aos pacotes: `@tc96/core-auth-config@0.1.0`, `@tc96/core-auth-api@0.1.0` e `better-auth@1.7.14` (peer explícito) em `apps/api/package.json`; `env.ts` com `createEnv({ ...databaseEnv, ...serverEnv, ...traceEnv, ...authEnv })`; `index.ts` com `createAuth` de config e `schema` de `@tc96/database/schemas`; `app.ts` e `modules/me/index.ts` com `import type { Auth }` de config e `authPlugin` de api; `test/test-auth.ts` com `createAuth` e `schema`; remover `apps/api/src/utils/auth/` — `tc96-mono/apps/api/package.json`, `tc96-mono/apps/api/src/env.ts`, `tc96-mono/apps/api/src/index.ts`, `tc96-mono/apps/api/src/app.ts`, `tc96-mono/apps/api/src/modules/me/index.ts`, `tc96-mono/apps/api/test/test-auth.ts`, `tc96-mono/apps/api/src/utils/auth/` (removido)
  - Depends on: T23
  - Done when: `apps/api/test/auth.test.ts` passa sem alteração: sign-up e sign-in por e-mail com 200 e cookie `HttpOnly`, senha errada com 401, `GET /me` com 200 com o cookie e 401 Problem Details sem ele.

- [x] T25 [AC-7] Remover `tc96-mono/packages/core/auth` e atualizar o `bun.lock` com `bun install`, com `bun run check` do tc96-mono passando, incluindo `apps/api/test/auth.test.ts` — `tc96-mono/packages/core/auth/` (removido), `tc96-mono/bun.lock`
  - Depends on: T24
  - Done when: a pasta `packages/core/auth` não existe mais, e `bun run check` do tc96-mono passa.

- [x] T26 [AC-8] Atualizar a documentação do tc96-mono: `AGENTS.md` (linha 3 cita `@tc96/core-auth-schemas`, `@tc96/core-auth-config` e `@tc96/core-auth-api` no lugar de `@tc96/auth`; o parágrafo Auth passa a descrever `createAuth` de config com `schema`, as tabelas por `authSchema({ users })` de `schemas/tables`, o plugin de api e a regra "mude as colunas no core e suba a versão da família") e `README.md` (árvore sem `packages/core/auth` e contagem de testes ajustada) — `tc96-mono/AGENTS.md`, `tc96-mono/README.md`
  - Depends on: T25
  - Done when: `AGENTS.md` e `README.md` citam os três pacotes e não citam mais `@tc96/auth`.

### Phase 8 · Polish

- [x] T27 [—] Escrever o `packages/auth/CHANGELOG.md` da família (Keep a Changelog), com a entrada `0.1.0` dizendo que o consumidor não precisa rodar `db:generate` nessa versão, e quando rodar nas versões seguintes — `packages/auth/CHANGELOG.md`
  - Depends on: T18 (proposed)
  - Done when: a entrada `0.1.0` diz que a versão não exige migration no consumidor, e o texto diz quando rodar `db:generate`.

- [x] T28 [—] Escrever o `README.md` de cada pacote da família (`schemas`, `config`, `api`): exports, peers, o caminho de tabela montada à mão com os construtores (em `schemas`), a regra de que todo id do Better Auth chega como string (em `config` e `api`), e a citação de `packages/auth/CHANGELOG.md` — `packages/auth/schemas/README.md`, `packages/auth/config/README.md`, `packages/auth/api/README.md`
  - Depends on: T18 (proposed)
  - Done when: cada README lista os exports e os peers do seu pacote e cita `packages/auth/CHANGELOG.md`.

- [x] T29 [AC-8] Provar no lint a direção `api → config → schemas`: um import de `@tc96/core-auth-api` a partir de `packages/auth/schemas` faz `bun run lint` falhar, e o lint passa com o código real do repo — `vite.config.ts` (feito em 2026-11-07 por `scripts/boundaries.test.ts` e pelos `entries.test.ts`, com fixtures negativas, já que o lint saiu com o Vite+; ADR-0004)
  - Depends on: T16 (proposed)
  - Done when: o caso de import na direção errada é recusado pelo lint, e `bun run lint` passa no repo com o código real.

- [ ] T30 [—] Atualizar os status em `.specs/` quando o dono responder: ADR-0001, ADR-0002 e ADR-0003 para `Accepted` (ou substituídos por um ADR novo), `spec.md` e `tasks.md` desta feature para `Approved` — `.specs/adr/`, `.specs/features/CORE-01-auth/`
  - Depends on: T4 (proposed)
  - Done when: nenhum documento da fase 1 fica em `Draft` ou `Proposed` sem a resposta do dono registrada no próprio arquivo.

### Order

- Phase 1 (Setup): T1 primeiro; T2, T3 e T4 depois de T1 (proposed); T5 depois de T1 e T2 (proposed). Em execução pelo agente de setup em 2026-11-07.
- Phase 2 (AC-2): T6 e T7 [P] depois de T5; T8 depois de T6; T9 depois de T6 e T7.
- Phase 3 (AC-1): T10 depois de T9 (schemas antes de config, pelo insumo); T11 depois de T10; T12 e T13 depois de T11, nessa ordem, pois dividem `test/auth.test.ts` (proposed); T14 depois de T10.
- Phase 4 (AC-3): T15 depois de T14 (config antes de api, pelo insumo); T16 depois de T15.
- Phase 5 (AC-4): T17 depois de T16 (build e pack vêm depois das fontes, pelo insumo); T18 depois de T17.
- Phase 6 (AC-5): T19, T20 e T21 [P] depois de T18; T22 depois de T19, T20, T21 e T3 (release depois do check verde e do workflow, pelo insumo).
- Phase 7 (AC-6, AC-7, AC-8): T23 depois de T22 (adoção depois de `0.1.0` no npm, pelo insumo); T24, T25 e T26 em sequência, num único PR.
- Phase 8 (Polish): T27 e T28 depois de T18 (proposed); T29 depois de T16 (proposed); T30 depois de T4 (proposed).

### Coverage

| Criterion | Tasks |
| --- | --- |
| AC-1 | T11, T12, T13, T14 |
| AC-2 | T6, T7, T8, T9 |
| AC-3 | T15, T16 |
| AC-4 | T17, T18 |
| AC-5 | T19, T20, T21, T22 |
| AC-6 | T23 |
| AC-7 | T24, T25 |
| AC-8 | T4, T26, T29 |

### Open questions

- [GAP: versão do Bun padrão da fábrica (1.3.14 até decidir) — decides: dono] (T1)
- [GAP: `organization` sempre ligado na 0.1.0; um consumidor sem multi-tenant precisa de `organization: false`, o que muda o tipo `Auth` — entra na 0.2.0? — decides: dono] (T11)
- [GAP: os repos são públicos, e o escopo `@tc96` no npm aceita seis pacotes públicos sob o nome `@tc96/core-auth-<responsabilidade>`? — decides: dono] (T22)
- (T30)
