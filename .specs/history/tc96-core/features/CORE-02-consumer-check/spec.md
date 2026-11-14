---
feature: consumer-check
id: CORE-02
status: Draft
roadmap: .specs/ROADMAP.md (fase 1)
depends: CORE-01, CORE-03
adr: ADR-0001, ADR-0003
---

> **Nota de 2026-11-14 (CORE-04):** esta feature foi escrita antes da CORE-04 e cita `scripts/`, que deixou de existir (o `@tc96/boundaries` falha se ele voltar). Leia cada caminho pela tabela abaixo; o comportamento descrito não muda.
>
> | Onde o texto diz | Leia |
> | --- | --- |
> | `scripts/consumer-mono.json` | `packages/tooling/consumer-check/consumer-mono.json` |
> | `scripts/test-consumer-mono.ts` | `packages/tooling/consumer-check/src/cli.ts` (o runner `@tc96/consumer-check`, kind `runner`, já criado vazio), com a lógica em módulos de `src/` nomeados pelo domínio |
> | `scripts/test-consumer-mono.test.ts`, `bun test scripts` | `packages/tooling/consumer-check/test/*.test.ts`, rodados por `bun run test:tooling` |
> | `test:scripts` | `test:tooling` (o workspace declara os scripts `test` e `typecheck`) |
> | `test:consumer:mono = bun scripts/test-consumer-mono.ts` | `test:consumer:mono = bun packages/tooling/consumer-check/src/cli.ts` |
> | `scripts/boundaries.test.ts` e o lint "`packages/**` não importa `scripts/**`" | `@tc96/boundaries`: ninguém importa um runner (regra 2 da ADR-0006) e a raiz não tem `scripts/` |
> | a lista dos seis pacotes a empacotar | `bun packages/tooling/release/src/cli.ts --list auth` (os sete, com `@tc96/core-server`), em vez de uma lista à mão |
>
> A T3 das tarefas fica obsoleta: o que ela conferia já é regra do `@tc96/boundaries`.

**Legenda dos rótulos.** **Fato** = lido no código, com `repo/caminho:linha` relativo a `/home/gabs/www/c/gabriel-melo/tc96/`. **Proposta** = decisão do planejador em 2026-11-07, sob delegação do dono ("depois, crie o teste redundante com template do tc96-mono para teste"), escrita como decidida até o dono responder; tudo neste documento que não é Fato nem Lacuna é Proposta. **Lacuna** = `[GAP: ... — decides: quem]`.

### Resumo

O CORE-02 adiciona ao tc96-core um check de consumidor: `bun run test:consumer:mono` empacota os pacotes locais, obtém o tc96-mono (template) num ref pinado, troca a dependência publicada pelo tarball local e roda as verificações do próprio consumidor. É "redundante" porque o CI do tc96-mono já prova que a versão publicada funciona no template; este check prova o inverso, que a próxima versão do core, ainda não publicada, continua integrando e autenticando por e-mail no template. O consumidor desta spec é quem publica o core: o fluxo de release (`release:check`) e o alarme semanal de que o template andou e o core não.

### Objetivos e não objetivos

- **Objetivos:**
  1. Um script `bun run test:consumer:mono` no tc96-core que empacota os pacotes locais, obtém o tc96-mono num ref pinado, troca a dependência pelo tarball e roda as verificações do consumidor.
  2. Um workflow que roda esse script em todo PR, em push na `main`, semanalmente e sob demanda.
  3. O `release:check` e o fluxo de release (skill `npm-release` portada) exigem o check verde.
- **Não objetivos:**
  - Subir Postgres ou os apps no CI: a prova de e-mail é o `apps/api/test/auth.test.ts` do consumidor (HTTP em processo sobre PGlite), não um navegador. Um E2E com Playwright é lacuna para depois.
  - Criar um repositório novo no GitHub a partir do template a cada rodada: um clone do template no ref pinado basta e não deixa lixo.
  - Checar drift no sentido consumidor → core (como o `parttens:check` do lemind): não existe, porque o consumidor não tem cópia do fonte.

### Consome

| Item | De | Onde está definido |
| --- | --- | --- |
| o tc96-mono no `ref` pinado, já consumindo a família `@tc96/core-auth-*` do npm (api e banco pela CORE-01, web pela CORE-03) | CORE-01 (`.specs/features/CORE-01-auth/spec.md`) e CORE-03 (`.specs/features/CORE-03-auth-client/spec.md`) | a spec da CORE-01 (a entrada não aponta seção); o valor concreto do `ref` está em Lacunas |
| a decisão de que o consumidor não guarda cópia do fonte do core | ADR-0001 (`.specs/adr/0001-core-packages-as-npm-dependencies.md`) | o ADR-0001; o passo `no-copy` a prova |
| script `typecheck` do tc96-mono | tc96-mono (`bun run typecheck`) | `tc96-mono/package.json:25` |
| script `lint` do tc96-mono | tc96-mono (`bun run lint`) | usado em `tc96-mono/package.json:29` (`check = bun run lint && vp check && bun run typecheck && bun run test`) |
| testes do `@tc96/database` (`test/drift.test.ts`, `test/tenancy.test.ts`) | tc96-mono (`bun run --filter @tc96/database test`) | `tc96-mono/packages/infra/database/test/drift.test.ts:13-20`; `tc96-mono/packages/infra/database/test/tenancy.test.ts:83-84` |
| testes do `@tc96/api` (`test/auth.test.ts`: sign-up, sign-in, 401, `/me`) | tc96-mono (`bun run --filter @tc96/api test`) | `tc96-mono/apps/api/test/auth.test.ts:38-57` (`/api/auth/*`) e `:59-73` (`GET /me`) |
| `bun pm pack` (gera o tarball de cada pacote) | Bun | a CLI do Bun; a entrada não cita arquivo; o uso está em "Fornece" |
| `git clone` do `repo` no `ref` | git | a CLI do git; a entrada não cita arquivo; o uso está em "Fornece" |
| token do GitHub (`GH_TOKEN`/`GITHUB_TOKEN`) para clonar o tc96-mono | GitHub (em CI, `secrets.GITHUB_TOKEN`) | `.github/workflows/consumer-check.yml` abaixo; repo privado em Lacunas |
| padrão de teste de consumidor: `run(command, cwd, capture)`, `pack(directory)`, `createConsumer(name)`, `saveReport` | tc96-parttens | `tc96-parttens/scripts/consumer.ts:14`, `:33`, `:56`; `tc96-parttens/scripts/test-consumer-registry.ts` (sem linha) |
| padrão de gate de release: `release:check`, workflow `release-check.yml`, skill `npm-release` | tc96-parttens | `tc96-parttens/package.json:34`; `tc96-parttens/.github/workflows/release-check.yml` (sem linha); `tc96-parttens/.claude/skills/npm-release/SKILL.md:15-17`, `:28-68` |

### Fornece

#### `scripts/consumer-mono.json`

- **Shape:**
  ```json
  { "repo": "gblsmlo/tc96-mono", "ref": "<sha do tc96-mono main depois da CORE-03>", "packages": { "@tc96/core-auth-schemas": "packages/auth/schemas", "@tc96/core-auth-config": "packages/auth/config", "@tc96/core-auth-api": "packages/auth/api", "@tc96/core-auth-actions": "packages/auth/actions", "@tc96/core-auth-hooks": "packages/auth/hooks", "@tc96/core-auth-forms": "packages/auth/forms" } }
  ```
  `repo` é o repositório do consumidor; `ref` é sha, tag ou branch; `packages` mapeia o nome de cada pacote a empacotar para o diretório dele no tc96-core. `[GAP: o valor de ref — o sha de tc96-mono main depois do merge do PR da CORE-03 — decides: implementador, no momento do merge]`
- **Invariants:**
  - É o único lugar onde vivem o `ref` e a lista de pacotes: seguir o template é mudar `ref`, cobrir um pacote novo é mudar `packages`; nenhum outro arquivo do tc96-core repete esses valores.
  - O README do tc96-core documenta o procedimento: "bump do ref = abrir PR mudando `ref`; o check do PR prova a compatibilidade".
- **Errors:** arquivo ausente, JSON inválido ou campo (`repo`, `ref`, `packages`) ausente: o script para antes de qualquer passo, com mensagem que nomeia o arquivo e o campo, e sai com `1`.

#### `scripts/test-consumer-mono.ts` (`bun run test:consumer:mono`)

- **Shape:** executado por `bun scripts/test-consumer-mono.ts`. Passos, em ordem, cada um com nome e duração no relatório:

  | # | Nome | O que faz |
  | --- | --- | --- |
  | 1 | `pack` | `bun run build` nos pacotes listados e `bun pm pack --destination .test-output/tarballs/<pacote>/` de cada um, uma pasta por pacote; o script pega o único `.tgz` da pasta em vez de calcular o nome, porque o Bun grava `@tc96/core-auth` como `tc96-core-auth-<version>.tgz` (o `pack` de `tc96-parttens/scripts/consumer.ts:33` adaptado para Bun) |
  | 2 | `fetch` | apaga `.test-output/consumer-mono` e obtém o consumidor. Se `CONSUMER_MONO_PATH` está definido, copia esse checkout local (sem `node_modules`, `.git`, `dist`), para rodar sem rede. Senão, `git clone --depth 1` do `repo` no `ref`: `git -c advice.detachedHead=false clone --depth 1 --branch <ref>` para tag/branch, ou clone + `git checkout <sha>` para sha (um `ref` de 40 caracteres hexadecimais é sha; qualquer outro é tag ou branch). O token (`GH_TOKEN`/`GITHUB_TOKEN`) vai pelo ambiente do git (`GIT_CONFIG_COUNT=1`, `GIT_CONFIG_KEY_0=http.https://github.com/.extraheader`, `GIT_CONFIG_VALUE_0=AUTHORIZATION: basic <base64 de x-access-token:TOKEN>`), nunca na URL nem nos argumentos |
  | 3 | `swap` | em todo `package.json` do workspace do consumidor que declare um dos `packages` em `dependencies`/`devDependencies`, troca a versão por `file:<caminho absoluto do tarball>`, e escreve no `package.json` da raiz um `overrides` com os mesmos nomes apontando para os tarballs (**Fato** medido em 2026-11-07: sem os `overrides`, o Bun resolve a dependência transitiva exata entre pacotes da família, como `config → schemas@0.1.0`, contra o npm e falha; com eles, reaproveita o tarball) |
  | 4 | `install` | `bun install` no consumidor, sem `--frozen-lockfile` (a dependência mudou), com `CI=true` |
  | 5 | `typecheck` | `bun run typecheck` |
  | 6 | `lint` | `bun run lint` |
  | 7 | `database` | `bun run --filter @tc96/database test` (drift e tenancy provam que `authSchema` não gera migration) |
  | 8 | `api` | `bun run --filter @tc96/api test` (prova o e-mail: sign-up, sign-in, 401, `/me`) |
  | 9 | `web` | `bun run build:web` (o Astro compila e faz o SSR das páginas com `SignInForm`/`SignUpForm` do core) |
  | 10 | `no-copy` | falha se existir no consumidor qualquer cópia do core: `packages/core/auth`, `apps/api/src/utils/auth`, `apps/web/src/features/auth/hooks`, `apps/web/src/features/auth/components/sign-in-form.tsx`, `apps/web/src/features/auth/lib/validators.ts`, `apps/web/src/features/auth/lib/feedback.ts` (ADR-0001 e ADR-0003) |
  | 11 | `peers` | falha se o lockfile do consumidor resolve mais de uma versão de `drizzle-orm`, `better-auth`, `react` ou `@tanstack/react-form` (`bun pm ls --all` no consumidor, filtrado por esses nomes): invariante 2 do ADR-0001 |

  - **Código de saída:** `0` se todos os passos passam; `1` em falha.
  - **Em falha:** imprime o nome do passo e as últimas 80 linhas da saída dele, grava o relatório e sai com `1`.
  - **Relatório** em `.test-output/reports/consumer-mono.json`: `{ passed, repo, ref, packages: { name: version }, steps: [{ name, status: 'passed' | 'failed' | 'skipped', ms }] }`, no espírito do `saveReport` do tc96-parttens.
  - **Helper:** `run(command, cwd, capture)` como `tc96-parttens/scripts/consumer.ts:14`.
  - **Flags:** `--only <passo>` repete um passo num consumidor já montado (dev loop): só esse passo roda, os outros ficam `skipped` no relatório e o código de saída é o desse passo; `--keep` não apaga `.test-output/consumer-mono` no início.
  - **Ambiente:** `CONSUMER_MONO_PATH` (checkout local, sem rede); `GH_TOKEN`/`GITHUB_TOKEN` (token para clonar, entregue ao git pelo ambiente, nunca na URL). A cauda impressa e o relatório nunca incluem valores de ambiente.
- **Invariants:**
  - Com todos os passos verdes, o código de saída é `0` e o relatório tem `passed: true` e os onze passos `passed`.
  - Um passo `failed` interrompe a execução: todos os passos depois dele ficam `skipped`, o relatório tem `passed: false` e o código de saída é `1`.
  - Com `CONSUMER_MONO_PATH` definido, nenhum `git clone` é executado e o check roda os mesmos passos.
  - O `swap` altera só as dependências listadas em `packages` (e o `overrides` da raiz para os mesmos nomes) e preserva o resto de cada `package.json`.
  - O relatório lista `repo`, `ref` e a versão (`packages: { name: version }`) de cada pacote empacotado.
  - Sem `--keep`, `.test-output/consumer-mono` é apagado antes do `fetch`.
- **Errors:**
  - `swap` falha se nenhum `package.json` do workspace declara o pacote, com mensagem que nomeia o pacote: o template deixou de usar o core, o que é um achado, não um sucesso.
  - `no-copy` falha, nomeando o caminho, se qualquer caminho da lista existe no consumidor: viola o ADR-0001 e o ADR-0003 (nenhuma cópia do fonte do core, nem no servidor nem na web).
  - `peers` falha, nomeando o pacote duplicado, se o lockfile resolve duas versões de `drizzle-orm`, `better-auth`, `react` ou `@tanstack/react-form`: duas cópias de `drizzle-orm` quebram os tipos de tabela (`tc96-mono/bunfig.toml:4`), e duas de `react` quebram os hooks.
  - Qualquer passo que sai com código diferente de zero encerra o script com `1`, como descrito em "Em falha".

#### `scripts/test-consumer-mono.test.ts` (`bun test scripts`)

- **Shape:** testes do `bun test` sobre o script, usando um consumidor falso em diretório temporário: um `package.json` de workspace que declara `@tc96/core-auth` e scripts `typecheck`/`lint`/`test` que são `exit 0` ou `exit 1`.
- **Invariants:**
  - `swap` troca só a dependência listada e preserva o resto do `package.json`.
  - Um passo com `exit 1` faz o runner parar nesse passo, marcar os seguintes como `skipped`, gravar o relatório com `passed: false` e devolver código `1`.
  - Nenhum `package.json` declarando o pacote faz `swap` falhar com a mensagem que nomeia o pacote.
  - Nenhum teste usa rede.
- **Errors:** um teste vermelho aqui é uma regressão do runner, não do core nem do template; `test:scripts` (abaixo) o roda dentro de `test`.

#### `.github/workflows/consumer-check.yml`

- **Shape:**
  - Gatilhos: `pull_request`; `push` com `branches [main]`; `schedule` com `cron '0 9 * * 1'` (segunda, 09:00 UTC); `workflow_dispatch`.
  - Passos: checkout; `oven-sh/setup-bun` com `bun-version-file: package.json`; cache do bun; `bun install --frozen-lockfile`; `bun run test:consumer:mono` com `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`; publica `.test-output/reports/consumer-mono.json` como artifact.
  - `timeout-minutes: 20`; `concurrency` com `group: consumer-check-${{ github.ref }}` e `cancel-in-progress: true`, como em `tc96-mono/.github/workflows/check.yml`.
- **Invariants:**
  - O workflow roda o check em todo pull request, em push na `main`, toda segunda às 09:00 UTC e sob demanda.
  - O relatório é anexado como artifact, inclusive quando o check falha (o relatório é gravado em falha).
  - O job é cancelado após 20 minutos.
- **Errors:** o job fica vermelho quando `test:consumer:mono` sai com `1`. `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` basta para repo público; repo privado pede um token com leitura do tc96-mono. `[GAP: o tc96-mono é privado? Então o workflow precisa de um token com leitura (fine-grained PAT ou GitHub App) em secrets — decides: dono]` `[GAP: frequência do cron (semanal proposta) — decides: dono]`

#### `package.json` do tc96-core, `.gitignore` e `scripts/boundaries.test.ts`

- **Shape:**
  - Scripts: `test:consumer:mono = bun scripts/test-consumer-mono.ts`; `test:scripts = bun test --isolate scripts`; `test` passa a incluir `test:scripts`; `release:check = bun run check && bun run test:consumer:mono && bun run pack:check`.
  - `.gitignore` com `.test-output/`.
  - `scripts/boundaries.test.ts` (ADR-0004): `packages/**` não importa `scripts/**`; `scripts/**` passa por `bun fmt --check` e `tsc -p scripts`.
- **Invariants:**
  - `release:check` executa `test:consumer:mono` entre `check` e `pack:check`.
  - `test` executa `test:scripts`.
  - `.test-output/` não entra no git.
  - Nenhum arquivo em `packages/**` importa um arquivo de `scripts/**`; o lint falha se importar.
- **Errors:** `release:check` falha, e o release não segue, quando `test:consumer:mono` sai com `1`.

#### Skill `npm-release` portada (`.claude/skills/npm-release/SKILL.md`)

- **Shape:** cópia de `tc96-parttens/.claude/skills/npm-release/SKILL.md` com estas mudanças: tag `core-auth-vX.Y.Z`; branch `chore/release-core-auth-X.Y.Z`; `release:check` incluindo o consumer check; e a regra "não há release com o consumer check vermelho; se o vermelho é do template, abre-se issue no tc96-mono e o release espera".
- **Invariants:**
  - A skill recusa seguir para `gh release create` sem `test:consumer:mono` verde.
  - A tag segue `core-auth-vX.Y.Z` e o branch segue `chore/release-core-auth-X.Y.Z`.
  - O resto da skill é o de `tc96-parttens/.claude/skills/npm-release/SKILL.md:28-68`, sem mudança além das listadas.
- **Errors:** check vermelho por culpa do template: abre-se issue no tc96-mono e o release espera; não há exceção para publicar assim mesmo.

### Critérios de aceitação

- AC-1 (o check roda de ponta a ponta): `bun run test:consumer:mono` empacota os pacotes de `scripts/consumer-mono.json`, obtém o tc96-mono no `ref` pinado, troca a dependência pelo tarball, instala e roda typecheck, lint, testes do `@tc96/database` e do `@tc96/api`, o build da web e as checagens `no-copy` e `peers`; sai com 0 e grava `.test-output/reports/consumer-mono.json` com `passed: true` e todos os passos `passed`.
- AC-2 (falha é falha): quando um passo do consumidor sai com código diferente de zero, o script para nesse passo, imprime o nome e a cauda da saída, marca os passos seguintes como `skipped`, grava `passed: false` e sai com 1. Provado por `scripts/test-consumer-mono.test.ts` com um consumidor falso, sem rede.
- AC-3 (sem rede): com `CONSUMER_MONO_PATH` apontando para um checkout local do tc96-mono, o check roda os mesmos passos sem clonar.
- AC-4 (CI): `consumer-check.yml` roda o check em todo pull request, em push na `main`, toda segunda às 09:00 UTC e sob demanda, e anexa o relatório como artifact.
- AC-5 (gate de release): `release:check` inclui `test:consumer:mono`, e a skill `npm-release` recusa seguir para `gh release create` sem ele verde.
- AC-6 (um só lugar para seguir o template): o `ref` e a lista de pacotes vivem só em `scripts/consumer-mono.json`; o README do tc96-core explica como fazer o bump e que o PR do bump é a prova de compatibilidade.

### O que já existe

- tc96-core está vazio: só `.git`, remoto `git@github.com:gblsmlo/tc96-core.git`, branch `main` sem nenhum commit — estado do levantamento, sem `file:line`.
- tc96-mono é o template de monorepo Bun e consumidor de referência — `tc96-mono/README.md:1-3`.
- tc96-mono: `packageManager: bun@1.3.14`; workspaces `apps/*`, `packages/config`, `packages/core/*`, `packages/infra/*`, `packages/ui`, `packages/utils`; scripts `typecheck`, `test`, `check = bun run lint && vp check && bun run typecheck && bun run test` — `tc96-mono/package.json:4`, `:5-8`, `:25`, `:26`, `:29`.
- tc96-mono usa `linker = "hoisted"` (uma cópia só de `drizzle-orm` para todo o workspace) — `tc96-mono/bunfig.toml:4`.
- O CI do tc96-mono: `bun-version-file: package.json`, `bun install --frozen-lockfile`, `bun run check` — `tc96-mono/.github/workflows/check.yml:23`, `:29`, `:30`.
- Hoje a cópia local do core de auth é `@tc96/auth`, em `packages/core/auth` do tc96-mono (a que o `no-copy` proíbe depois da CORE-01) — `tc96-mono/packages/core/auth/package.json:14-15`; `tc96-mono/AGENTS.md:17`.
- `drift.test.ts` espera `generateMigration(snapshot, current)` igual a `[]`; `tenancy.test.ts` espera `findTenantIsolationViolations(db, schema, { notTenantOwned })` igual a `[]` — `tc96-mono/packages/infra/database/test/drift.test.ts:13-20`; `tc96-mono/packages/infra/database/test/tenancy.test.ts:83-84`.
- `apps/api/test/auth.test.ts`: `POST /api/auth/sign-up/email` responde 200 com cookie `better-auth.session_token=` HttpOnly e cria `users` id 1; `POST /api/auth/sign-in/email` responde 200 e senha errada 401; `GET /me` responde 200 com só os campos públicos e 401 Problem Details sem sessão — `tc96-mono/apps/api/test/auth.test.ts:38-57`, `:39`, `:46-49`, `:59-73`, `:60`, `:69`.
- `createTestAuth(db)` do consumidor monta `createAuth` com segredo de teste, sem Postgres — `tc96-mono/apps/api/test/test-auth.ts:1-6`; `tc96-mono/README.md:98` (testes todos em PGlite, sem Postgres).
- `run(command, cwd, capture)` usa `spawnSync` e falha com status e stderr; `pack(directory)` usa `npm pack --json --pack-destination .test-output/tarballs`; `createConsumer(name)` copia `apps/example`, aponta `@tc96/parttens` para `file:<tarball>` e roda `npm install` — `tc96-parttens/scripts/consumer.ts:14`, `:33`, `:56`.
- `test-consumer-registry.ts` instala patterns e templates num consumidor de teste, confere arquivos e grava um relatório com `saveReport` — `tc96-parttens/scripts/test-consumer-registry.ts` (sem linha).
- `release:check` do tc96-parttens: `bun run check && bun run test:consumer:registry && bun run test:consumer:ssr && bun run bench:views && bun run pack:check`; `test:consumer:registry = bun scripts/test-consumer-registry.ts` — `tc96-parttens/package.json:34`, `:36`.
- `release-check.yml` do tc96-parttens roda `release:check` em PRs cujo branch começa com `chore/release-` e por `workflow_dispatch` — `tc96-parttens/.github/workflows/release-check.yml` (sem linha).
- A skill `npm-release` do tc96-parttens: gates local e de CI, `scripts/release.ts`, passos de escolher versão a confirmar no npm — `tc96-parttens/.claude/skills/npm-release/SKILL.md:15-17`, `:28-68`.

### Decisões de fronteira

- O consumidor é um clone do tc96-mono no `ref` pinado, não um repositório criado a partir do template — o clone prova a mesma coisa e não deixa lixo.
- `ref` e lista de pacotes vivem só em `scripts/consumer-mono.json` — um único lugar para seguir o template; o PR do bump é a prova de compatibilidade.
- `swap` falha quando nenhum `package.json` declara o pacote — o template deixou de usar o core, e isso é um achado, não um sucesso.
- `install` roda sem `--frozen-lockfile` — a dependência mudou para o tarball, então o lockfile do consumidor não bate.
- `CONSUMER_MONO_PATH` permite rodar sem rede com um checkout local — dev loop e AC-3.
- A prova de e-mail é o `apps/api/test/auth.test.ts` do consumidor, em processo sobre PGlite — sem Postgres, sem navegador no CI.
- `no-copy` é um passo do check — cobra a invariante do ADR-0001 e do ADR-0003 (nenhuma cópia do fonte do core, no servidor nem na web).
- `web` é um passo do check — o build do Astro é a prova de que os formulários do core compilam e renderizam no SSR do consumidor.
- `peers` é um passo do check — cobra a invariante 2 do ADR-0001 (uma versão só de `drizzle-orm` e de `better-auth` no consumidor).
- O gate de release pertence a quem publica (o tc96-core): o check roda no CI do tc96-core, não no do tc96-mono — o tc96-mono pina versões publicadas.
- Não há check de drift consumidor → core — o consumidor não tem cópia do fonte.
- Cron semanal, segunda às 09:00 UTC — alarme de que o template andou e o core não (frequência em Lacunas).

### Alternativas consideradas

| Alternativa | Por que perdeu |
| --- | --- |
| Manter uma cópia reduzida do tc96-mono dentro do tc96-core como fixture | Diverge do template de verdade e some o valor de "redundante com o template" |
| Criar um repositório do template via `gh repo create --template` a cada rodada | Deixa repositórios órfãos e exige permissão de criação; o clone num ref pinado prova a mesma coisa |
| Rodar o check no CI do tc96-mono contra o `main` do tc96-core | O tc96-mono pina versões publicadas; o gate pertence a quem publica |
| Subir Postgres e Playwright para provar o login no navegador | Os testes HTTP do consumidor já cobrem sign-up/sign-in/`/me` em processo; o E2E fica como lacuna |

### Preocupações transversais

- **Segurança e privacidade:** o token (`GH_TOKEN`/`GITHUB_TOKEN`) chega ao git pelo ambiente, nunca na URL nem nos argumentos, e nunca aparece na cauda impressa nem no relatório; no CI, `secrets.GITHUB_TOKEN` basta para repo público; repo privado pede token com leitura do tc96-mono (Lacunas).
- **Observabilidade:** cada passo tem nome e duração (`ms`) no relatório `.test-output/reports/consumer-mono.json`, anexado como artifact no CI; em falha, o nome do passo e as últimas 80 linhas da saída são impressos.
- **Migração e rollout:** o `ref` avança por PR que muda `scripts/consumer-mono.json`; o check do PR prova a compatibilidade. O cron semanal avisa quando o template andou e o core não.

### Lacunas abertas

- [GAP: o tc96-mono é privado? Então o workflow precisa de um token com leitura (fine-grained PAT ou GitHub App) em `secrets` — decides: dono]
- [GAP: E2E no navegador (Playwright) com Postgres no CI entra na fase 3 ou nunca? — decides: dono]
- [GAP: frequência do cron (semanal proposta) — decides: dono]
- [GAP: o valor de `ref` — o sha de tc96-mono `main` depois do merge do PR da CORE-03 — decides: implementador, no momento do merge]

### Fora deste arquivo

| Pertence a | O quê |
| --- | --- |
| a lista de tarefas (`doc-tasks`) | ordem dos passos de construção, arquivos, comandos |
| o PRD ou a feature (`doc-prd`, `doc-feature`) | por que a feature existe e seus critérios de aceitação |
| um ADR (`doc-adr`) | uma decisão que sobrevive a esta feature (o ADR-0001 já cobre a ausência de cópia do fonte) |
