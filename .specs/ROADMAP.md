---
title: Roadmap da fábrica de software tc96
status: Draft
date: 2026-11-07
owner: dono do tc96 (aprova); planejador: Claude, sob delegação de 2026-11-07
---

> **Histórico:** este documento descreve o modelo SSOT do tc96-core (pacotes publicados no npm) e foi substituído por `.specs/TEMPLATE.md` e pela ADR-0007 (`.specs/adr/0007-tc96-mono-as-kickoff-template.md`); os caminhos citados aqui são do tc96-core.

# tc96-core como SSOT do backend: plano faseado

Rótulos: **Fato** é o que foi lido no código em 2026-11-07, com `repo/caminho:linha` relativo a `/home/gabs/www/c/gabriel-melo/tc96/`; **Proposta** é uma decisão do planejador sob a delegação do dono ("planeje a primeira fase do tc96-core para auth"), escrita como decidida até o dono responder; **Lacuna** é `[GAP: pergunta — decide: quem]`. Os documentos nascem `Draft` e o dono aprova na conversa, como no tc96-parttens (`tc96-parttens/AGENTS.md:136-146`).

## 1. Onde estamos (Fato)

| Repo | Papel hoje | Estado |
| --- | --- | --- |
| `tc96-parttens` (vira `tc96-ui`) | SSOT do frontend: patterns, elements, helpers, templates (app shells) e ui (COSS), instalados como **fonte** no consumidor por `npx @tc96/parttens add` | `@tc96/parttens` 0.22.0 no npm; release por GitHub release + `publish.yml`; teste de consumidor em `scripts/test-consumer-registry.ts` |
| `tc96-mono` | Template de monorepo Bun (api Elysia, admin TanStack Start, web Astro; `packages/core/{users,auth}`, `packages/infra/{database,env,observability}`, `ui`, `utils`) e consumidor de referência | `@tc96/*` como escopo local; auth por e-mail já funciona (`tc96-mono/apps/api/test/auth.test.ts`); nenhum pacote vem de fora além do parttens |
| `lemind-mono` | Produto (Lemind), consumidor em produção, mesmo desenho do template | consome o parttens com `parttens:check` contra drift; tem `@lemind/auth` com hooks de workspace e colunas extras em `members` |
| `tc96-core` | SSOT do backend (este repo) | fundação pronta em 2026-11-07 (workspaces, `@tc96/config`, tooling nativo do Bun 1.4.4 (`bun fmt`, `bun check`; ADR-0004) com a direção da família provada por testes, `check.yml`, esqueleto de `@tc96/core-auth-schemas`, `bun.lock`; `bun run check` verde), ainda sem commit: remoto `gblsmlo/tc96-core`, `main` sem commits |

O problema que o tc96-core resolve: `packages/core/auth` do tc96-mono (`tc96-mono/packages/core/auth/src/auth.ts:25-33`) e do lemind-mono (`lemind-mono/packages/core/auth/src/auth.ts:31-39`) são cópias que já divergiram (`cookieDomain`, hooks de organização, `members.archivedAt`) e nenhum caminho leva uma melhoria de volta ao template nem a um projeto novo. O mesmo vale para `database` (testing, tenancy), `env`, `observability` e o plugin Elysia de auth.

## 2. Princípios da fábrica (Proposta; ADR-0001 e ADR-0002)

1. **Direção única.** SSOT → consumidor. Uma mudança genérica é PR no SSOT e uma release; uma mudança de um produto só é opção do pacote, extensão no consumidor ou, por pouco tempo, `bun patch`. É a regra que o lemind já aplica ao parttens (`lemind-mono/AGENTS.md:50`).
2. **UI é fonte que o consumidor possui; core é dependência que o consumidor atualiza.** O tc96-ui copia componentes porque tema, tokens e aparência são do produto. O tc96-core publica `@tc96/core-<domínio>` no npm porque código de segurança e de persistência pede uma versão só, semver e changelog, não cópias (ADR-0001).
3. **O consumidor é dono do banco, do env e da composição.** Tabelas chegam como fábricas de schema que o `database` do consumidor adota; migrations, RLS e deploy continuam dele (ADR-0002). `createX(db, options)` recebe `db` como primeiro argumento, como hoje (`tc96-mono/AGENTS.md:37`).
4. **Mesma base nos dois lados; tooling nativo no core.** Bun workspaces, `bun test` em PGlite, TypeScript 7 e `check.yml` iguais aos dos consumidores (`tc96-mono/.github/workflows/check.yml`). No tc96-core o formato é `bun fmt`, os tipos `tsc`/`bun check`, e as regras de fronteira são testes (`@tc96/boundaries` em `packages/tooling/boundaries` desde a CORE-04, ADR-0006, e `entries.test.ts` por pacote), com `[lint]` preparado no `bunfig.toml` para o `bun lint` estável (ADR-0004, decidido pelo dono em 2026-11-07). Os consumidores seguem com Vite+ até decidirem.
5. **Toda release passa pelo template.** O tc96-mono é o consumidor de teste do core (CORE-02), como `apps/example` é o do parttens.
6. **Versionamento.** Semver por pacote; `0.x` até o lemind adotar; o CHANGELOG diz quando o consumidor precisa rodar `db:generate`.
7. **Specs.** `.specs/ROADMAP.md`, `.specs/adr/NNNN-<slug>.md`, `.specs/features/<ID>/spec.md` + `tasks.md`; `Draft` até o dono aprovar.
8. **Auth é vertical e por responsabilidade (reforço do dono, 2026-11-07; ADR-0003).** O que é domínio de auth é do tc96-core, do banco ao formulário: `schemas` (tabelas e validadores), `config` (`createAuth`, env), `api` (plugin Elysia), `actions` (funções e handlers), `hooks` (React) e `forms` (`SignInForm`, `SignUpForm`). Shell, página, layout e elementos de UI (`PasswordField`) são do tc96-ui ou do consumidor; os formulários do core recebem os componentes COSS do consumidor por injeção (`AuthFormsProvider`). A família publica em lockstep (`@tc96/core-auth-<responsabilidade>`, tag `core-auth-vX.Y.Z`).

## 3. Fases

| Fase | Objetivo | Entregas | Critério de saída | Depende de |
| --- | --- | --- | --- | --- |
| 0 · Fundação (feita em 2026-11-07) | O tc96-core existe como monorepo com as mesmas regras dos consumidores | `package.json` com workspaces, `bunfig.toml` (`[fmt]`, `[lint]`), `packages/config`, `scripts/boundaries.test.ts`, `check.yml`, `publish.yml`, `AGENTS.md`, `README.md`, `.specs/` | `bun run check` verde no CI com um pacote dentro | nada |
| 1 · Auth | A família auth sai do core e o template a consome do banco ao formulário | **CORE-01** lado servidor: `@tc96/core-auth-schemas`, `-config`, `-api` 0.1.0 + api e banco do tc96-mono; **CORE-03** lado cliente: `@tc96/core-auth-actions`, `-hooks`, `-forms` 0.2.0 + web do tc96-mono; **CORE-02** consumer check com o template; **CORE-04** arquitetura do monorepo (kinds, manifesto `tc96`, `packages/tooling`, fachada `@tc96/core-server`, entrada `./server` de `actions`; `.specs/ARCHITECTURE.md`, ADR-0005, ADR-0006) antes da primeira publicação | **Done do dono:** o core tem `packages/auth/*`; o tc96-mono autentica por e-mail com formulário e api do core (CORE-01 AC-6/AC-7, CORE-03 AC-6/AC-7); CORE-02 verde no CI | 0 (a CORE-01 carrega a fase 0 nas suas tarefas de setup) |
| 2 · Lemind | O produto em produção adota o core | lemind troca `@lemind/auth` pela família: `schemas` com `memberColumns`/`organizationColumns` + colunas próprias, `config` com `organization` passthrough (hooks, `additionalFields`) e `cookieDomain`, `api`, e o admin com os handlers de `actions` (proxy, sessão, logout); o que faltar vira 0.3.0 | `bun run check` do lemind verde sem `packages/core/auth` nem cópias na web e no admin | 1 |
| 3 · Infra | Os pacotes técnicos repetidos viram pacotes do core | `@tc96/core-database` (`createDb`, `createTestDb`, `tenantTable`, `withOrganization`, `findTenantIsolationViolations`, teste de drift reutilizável), `@tc96/core-env` (`createEnv` e os shapes), `@tc96/core-observability`, `@tc96/core-http` (Problem Details e os utilitários de resposta do Elysia; o plugin de auth já saiu na fase 1 como `@tc96/core-auth-api`) | tc96-mono sem `packages/infra/{env,observability}` e sem `utils/problem` duplicado; consumer check cobre cada pacote | 1 |
| 4 · UI e tooling comum | tc96-parttens vira tc96-ui e os dois SSOT compartilham o fluxo | rename e redirecionamento do npm; elemento `password-field` no tc96-ui (hoje copiado na web do tc96-mono); stories dos formulários do core no Storybook do tc96-ui; skill `npm-release` e padrão de consumer check comuns; docs listando core + ui | tc96-ui publicado; mesma skill de release nos dois repos | 1 |
| 5 · Scaffolding | Um projeto novo nasce do template em menos de uma hora | tc96-mono como template GitHub + script de escopo (`@tc96/*` → `@acme/*`) que preserva `@tc96/core-*`; política de upgrade (Renovate/Dependabot para `@tc96/*`); handbook da fábrica | projeto novo criado, com login por e-mail funcionando `[GAP: meta de tempo — decide: dono]` | 2, 3, 4 |

### Fase 3: o kind de cada pacote (CORE-04, 2026-11-14)

Cada pacote da fase 3 é uma família própria, com os kinds do `.specs/ARCHITECTURE.md` (seção 3) declarados no manifesto `tc96`, e nenhum tem client:

| Família | Pacotes e kind |
| --- | --- |
| `database` | **core**: `./tables` (as fábricas de tabela, como `tenantTable`); **sdk**: `createDb` e `withOrganization` (a transação com o tenant) |
| `env` | **core**: os shapes de env; **sdk**: `createEnv` |
| `http` | **sdk**: Problem Details e os utilitários de resposta do Elysia |
| `observability` | **sdk** |

As famílias se compõem no consumidor, por injeção (como `authSchema({ users })` e `createAuth(db, …)` já fazem): nenhum `src/**` importa pacote de outra família (regra 5 da seção 3.1). O consumidor importa cada pacote da fase 3 direto, nunca pela fachada `@tc96/core-server`, que re-exporta só o sdk da família auth (ADR-0005); ampliar a fachada pede uma ADR.

Fora de qualquer fase por enquanto: provedores sociais, 2FA e passkeys na família auth; a adoção da sessão no admin do tc96-mono (os handlers já saem em `actions`; a rota de proxy e os guards no admin esperam o dono); E2E com navegador no CI; i18n das mensagens dos validadores e dos rótulos dos formulários.

E2E com navegador (#79): existe localmente, `bun run test:e2e` (`packages/tooling/e2e`, Playwright sob Bun, banco `tc96_e2e`), fora do `bun run check`. No CI é opt-in: `.github/workflows/e2e.yml` roda só por `workflow_dispatch` ou com o label `e2e` no pull request; o que segue fora de fase é o E2E obrigatório no CI. As jornadas de auth são a #80.

## 4. Fase 1 em detalhe

| Feature | Entrega | Documentos |
| --- | --- | --- |
| CORE-01 · auth, lado servidor | `packages/auth/schemas` (`./tables`: `authSchema({ users })` e os construtores de colunas; `./validators`: e-mail, nome, senha em zod), `packages/auth/config` (`createAuth(db, { schema, secret, baseURL, trustedOrigins?, cookieDomain?, organization? })`, `authEnv`, `authClientEnv`), `packages/auth/api` (`authPlugin`: `/api/auth/*` e a macro `auth` 401), testes em PGlite, build `dist/`, release `core-auth-v0.1.0`; adoção na api e no banco do tc96-mono (sem nova migration; `packages/core/auth` e `apps/api/src/utils/auth` removidos; `apps/api/test/auth.test.ts` como prova do e-mail por HTTP) | `features/CORE-01-auth/spec.md`, `features/CORE-01-auth/tasks.md`, `adr/0001-*.md`, `adr/0002-*.md`, `adr/0003-*.md` |
| CORE-03 · auth, lado cliente | `packages/auth/actions` (`signInWithEmail`, `signUpWithEmail`, `signOut`, mensagens e `authFeedback`, `redirectTo`, `loginUrl`, `proxyAuthRequest`, `fetchSessionUser`), `packages/auth/hooks` (`createAuthClient`, `useSignInForm`, `useSignUpForm`, `useSession`, `useRedirectSignedIn`), `packages/auth/forms` (`AuthFormsProvider`, `SignInForm`, `SignUpForm`, rótulos pt-BR), testes com DOM, release `core-auth-v0.2.0`; adoção na web do tc96-mono (`features/auth` vira cliente + objeto `ui` + páginas) e a UAT de e-mail de ponta a ponta | `features/CORE-03-auth-client/spec.md`, `features/CORE-03-auth-client/tasks.md`, `adr/0003-*.md` |
| CORE-02 · consumer check | `bun run test:consumer:mono`: empacota os seis pacotes, clona o tc96-mono num ref pinado, troca as dependências pelos tarballs e roda typecheck, lint, testes do `database` e da `api`, o build da web e as checagens `no-copy` e `peers`; workflow em PR, push, semanal e sob demanda; `release:check` o exige | `features/CORE-02-consumer-check/spec.md`, `features/CORE-02-consumer-check/tasks.md` |
| CORE-04 · arquitetura do monorepo | ondas 1 a 5 de `.specs/ARCHITECTURE.md`: manifesto `tc96` e runner de fronteiras, kits (`test-kit`, `package-checks`, `auth/testing`), runners (`release`, casa do `consumer-check`), corte servidor/cliente em `actions` e `@tc96/core` → `@tc96/core-server`, guia no `AGENTS.md` | `ARCHITECTURE.md`, `adr/0005-core-server-facade.md`, `adr/0006-monorepo-kinds-manifest-and-tooling.md`, `features/CORE-04-architecture/spec.md`, `features/CORE-04-architecture/tasks.md` |

Ordem: CORE-01 (setup do repo → `schemas`, `config`, `api` → release 0.1.0 → PR na api e no banco do tc96-mono), depois CORE-03 (`actions`, `hooks`, `forms` → release 0.2.0 → PR na web do tc96-mono → UAT de e-mail de ponta a ponta), e só então CORE-02 (precisa de um tc96-mono que já consome a família do npm). A CORE-04 entra antes da primeira publicação: o dono decidiu em 2026-11-14 segurar a T22 (`core-auth-v0.1.0`) até as ondas 1 a 4 de `.specs/ARCHITECTURE.md` terminarem. A fase fecha quando o dono registra o done (CORE-01 + CORE-03) e o workflow da CORE-02 está verde.

## 5. Riscos e mitigações (Proposta)

| Risco | Mitigação |
| --- | --- |
| Duas cópias de `drizzle-orm` ou de `better-auth` no consumidor quebram tipos e cookies | peers no pacote, `linker = "hoisted"` no consumidor (`tc96-mono/bunfig.toml:4`), probe `bun pm ls` no consumer check |
| A fábrica de tabelas gera DDL diferente e o consumidor ganha uma migration indevida | nomes de índice e FK idênticos aos do tc96-mono; `drift.test.ts` do consumidor e o consumer check falham antes da release |
| `drizzle-kit` (Node) não resolve imports relativos sem extensão dentro do pacote | um bundle ESM por entrada com `bun build`; `.d.ts` por `tsc` |
| Repos privados impedem o clone no CI | `[GAP: visibilidade e token — decide: dono]` |
| Versões de Bun divergentes (parttens 1.4.2, tc96-mono 1.3.14) | `[GAP: versão padrão da fábrica — decide: dono]`; `bun-version-file: package.json` em todo workflow |
| Um projeto novo renomeia `@tc96/*` e quebra `@tc96/core-*` | o script de escopo da fase 5 ignora `@tc96/core-*`; até lá, o README do template avisa |

## 6. Lacunas abertas (decide: dono)

- Nome dos pacotes: `@tc96/core-auth-<responsabilidade>` em lockstep, com a fachada do lado servidor como `@tc96/core-server` (decidido pelo dono em 2026-11-14; ADR-0005).
- [GAP: `password-field` como elemento do tc96-ui: issue no tc96-parttens agora ou fase 4? — decide: dono]
- [GAP: stories dos formulários do core no Storybook do tc96-ui — decide: dono]
- Versão do Bun: o tc96-core pina `bun@1.4.4` (decidido pelo dono em 2026-11-07, ADR-0004); os consumidores sobem quando adotam o core: o tc96-mono passou a 1.4.4 na adoção (o 1.3.14 não extrai os tarballs `file:` vendorizados), o parttens segue em 1.4.2. [GAP: trocar `tsc --noEmit` do gate do core por `bun check`? — decide: dono] [GAP: ligar o `bun lint` no `check` quando chegar ao estável — decide: dono]
- [GAP: `organization` sempre ligado na 0.1.0; `organization: false` entra na 0.2.0? — decide: dono]
- [GAP: tc96-core e tc96-mono são públicos? token para o consumer check — decide: dono]
- [GAP: `NPM_TOKEN` em `secrets` do tc96-core para a primeira publicação de cada pacote (o npm só aceita trusted publisher em pacote que já existe); depois, trocar para trusted publishing e remover o token? — decide: dono]
- [GAP: em que fase o admin do tc96-mono passa a ler a sessão (3 ou 5)? — decide: dono]
- [GAP: meta de tempo para "projeto novo autenticando" na fase 5 — decide: dono]

## 7. Documentos

- `adr/0001-core-packages-as-npm-dependencies.md`, `adr/0002-auth-tables-as-consumer-adopted-factory.md`, `adr/0003-auth-package-family-forms-are-core.md`, `adr/0004-native-bun-toolchain-rules-as-tests.md`, `adr/0005-core-server-facade.md`, `adr/0006-monorepo-kinds-manifest-and-tooling.md`
- `ARCHITECTURE.md` (kinds core, sdk, client, runner e kit; plano em ondas)
- `features/CORE-01-auth/spec.md`, `features/CORE-01-auth/tasks.md` (lado servidor)
- `features/CORE-03-auth-client/spec.md`, `features/CORE-03-auth-client/tasks.md` (lado cliente)
- `features/CORE-02-consumer-check/spec.md`, `features/CORE-02-consumer-check/tasks.md`
- `features/CORE-04-architecture/spec.md`, `features/CORE-04-architecture/tasks.md` (arquitetura do monorepo)
