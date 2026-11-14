---
source: .specs/features/CORE-02-consumer-check/spec.md
criteria: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
status: Draft
depends: CORE-01, CORE-03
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

### Phase 1 · Setup

- [ ] T1 [P] [AC-6] Escrever `scripts/consumer-mono.json` com `repo` e `packages`, sem `ref` até a T17 — `scripts/consumer-mono.json`
  - Depends on: none
  - Done when: o arquivo é JSON válido com `"repo": "gblsmlo/tc96-mono"` e `"packages"` mapeando os seis pacotes da família (`@tc96/core-auth-schemas`, `-config`, `-api`, `-actions`, `-hooks`, `-forms`) para `packages/auth/<responsabilidade>`.

- [ ] T2 [P] [—] Ignorar `.test-output/` no git — `.gitignore`
  - Depends on: none
  - Done when: `.gitignore` lista `.test-output/` e um arquivo criado dentro dele não aparece em `git status`.

- [ ] T3 [P] [—] Confirmar que `scripts/boundaries.test.ts` proíbe `packages/**` de importar `scripts/**` e que `scripts/**` passa por `bun fmt --check` e `tsc -p scripts` (ADR-0004; já existe desde 2026-11-07, só conferir) — `scripts/boundaries.test.ts`
  - Depends on: none
  - Done when: um arquivo de prova em `packages/` que importa de `scripts/` faz o lint falhar, e o lint passa depois que o arquivo é removido.

- [ ] T4 [AC-6] Documentar o procedimento de bump no `README.md`: abrir PR que muda `ref` em `scripts/consumer-mono.json`, e o check desse PR prova a compatibilidade — `README.md`
  - Depends on: T1
  - Done when: o README tem um parágrafo com esse procedimento e cita `scripts/consumer-mono.json`.

### Phase 2 · Foundation

- [ ] T5 [—] Carregar `scripts/consumer-mono.json` e parar antes de qualquer passo quando ele falta ou é inválido, com mensagem que nomeia o arquivo ou o campo; registrar `test:consumer:mono` e `test:scripts` e incluir `test:scripts` em `test` — `scripts/test-consumer-mono.ts`, `scripts/test-consumer-mono.test.ts`, `package.json`
  - Depends on: T1
  - Done when: `bun run test:scripts` passa os testes em que o arquivo ausente e o campo `packages` ausente saem com código 1 antes de qualquer passo, com mensagem que nomeia o arquivo ou o campo.

- [ ] T6 [AC-2] Rodar os passos em ordem e parar no primeiro que falha: marcar os seguintes como `skipped`, imprimir o nome do passo e as últimas 80 linhas da saída dele, gravar `.test-output/reports/consumer-mono.json` com `passed: false` e sair com 1 — `scripts/test-consumer-mono.ts`
  - Depends on: T5
  - Done when: o teste com consumidor falso em diretório temporário, cujo `typecheck` sai com 1, mostra os passos seguintes `skipped`, o relatório com `passed: false` e código de saída 1, sem rede.

- [ ] T7 [AC-1] Empacotar cada pacote listado: `bun run build` e `bun pm pack --destination .test-output/tarballs/<pacote>/`, uma pasta por pacote, lendo o único `.tgz` da pasta em vez de calcular o nome (o Bun grava `@tc96/core-auth` como `tc96-core-auth-<version>.tgz`) — `scripts/test-consumer-mono.ts`
  - Depends on: T6
  - Done when: o teste empacota um pacote falso em diretório temporário e encontra o único `.tgz` na pasta desse pacote.

- [ ] T8 [AC-1] Trocar a versão de cada pacote listado por `file:<caminho absoluto do tarball>` em todo `package.json` do workspace que o declare em `dependencies` ou `devDependencies`, preservando o resto do arquivo; escrever no `package.json` da raiz um `overrides` com os mesmos nomes apontando para os tarballs (sem ele o Bun resolve a dependência transitiva exata entre pacotes da família contra o npm e falha, Fato de 2026-11-07); falhar nomeando o pacote quando nenhum o declara — `scripts/test-consumer-mono.ts`
  - Depends on: T6, T7
  - Done when: o teste mostra que só a dependência listada muda, o restante do `package.json` fica igual, e um consumidor sem nenhum `package.json` declarando o pacote falha com o nome dele na mensagem.

- [ ] T9 [AC-1] Gravar o relatório de sucesso com `passed: true`, `repo`, `ref`, `packages` (nome e versão de cada pacote) e os passos `passed`, cada um com `ms` — `scripts/test-consumer-mono.ts`
  - Depends on: T6, T7
  - Done when: o teste com consumidor falso em que todos os passos passam grava `passed: true`, `repo`, `ref`, a versão de cada pacote e onze passos `passed`, cada um com `ms`.

- [ ] T10 [—] Aceitar `--only <passo>`: rodar só esse passo num consumidor já montado, marcar os outros como `skipped` e sair com o código desse passo — `scripts/test-consumer-mono.ts`
  - Depends on: T6
  - Done when: o teste roda `--only typecheck` num consumidor falso cujo `typecheck` sai com 1 e vê código 1 com os outros passos `skipped`; com `typecheck` saindo com 0, vê código 0.

### Phase 3 · Consumidor, fetch e prova de ponta a ponta (AC-1, AC-3)

- [ ] T11 [AC-3] Obter o consumidor de `CONSUMER_MONO_PATH` copiando o checkout sem `node_modules`, `.git` e `dist`, apagando `.test-output/consumer-mono` antes, salvo com `--keep` — `scripts/test-consumer-mono.ts`
  - Depends on: T6
  - Done when: o passo `fetch` passa a partir de um checkout falso que tem `node_modules`, `.git` e `dist`, nenhum dos três é copiado, nenhum clone roda, e com `--keep` uma pasta já existente permanece.

- [ ] T12 [AC-1] Clonar `repo` no `ref` quando `CONSUMER_MONO_PATH` não está definido: `git -c advice.detachedHead=false clone --depth 1 --branch <ref>` para tag ou branch, clone e `git checkout <sha>` para sha; o token vai pelo ambiente (`GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0`, `GIT_CONFIG_VALUE_0`), nunca na URL; um `ref` de 40 caracteres hexadecimais é sha, qualquer outro é tag ou branch — `scripts/test-consumer-mono.ts`
  - Depends on: T11
  - Done when: o teste da função que monta o comando mostra que URL e argumentos não contêm o token, e que o ambiente o traz só em `GIT_CONFIG_VALUE_0` como `AUTHORIZATION: basic <base64 de x-access-token:TOKEN>`, sem rede.

- [ ] T13 [—] Impedir que o token apareça na cauda impressa e no relatório — `scripts/test-consumer-mono.ts`
  - Depends on: T6, T12
  - Done when: o teste com um passo falso que imprime o valor do token mostra que ele não aparece na cauda impressa nem em `consumer-mono.json`.

- [ ] T14 [AC-1] Instalar o consumidor sem `--frozen-lockfile` e com `CI=true`, depois rodar `typecheck` e `lint` nele — `scripts/test-consumer-mono.ts`
  - Depends on: T8, T11
  - Done when: com consumidor falso cujos `typecheck` e `lint` saem com 0, os três passos passam, e o comando de instalação é `bun install` sem `--frozen-lockfile` e com `CI=true`.

- [ ] T15 [AC-1] Rodar `bun run --filter @tc96/database test`, `bun run --filter @tc96/api test` e `bun run build:web` no consumidor — `scripts/test-consumer-mono.ts`
  - Depends on: T14
  - Done when: com consumidor falso que tem os pacotes `@tc96/database` e `@tc96/api` com script `test` e um script raiz `build:web`, os três passos passam, e um script que sai com 1 faz o passo correspondente falhar.

- [ ] T16 [AC-1] Rodar as checagens `no-copy` (falhar nomeando o caminho quando o consumidor tem qualquer cópia do core: `packages/core/auth`, `apps/api/src/utils/auth`, `apps/web/src/features/auth/hooks`, `apps/web/src/features/auth/components/sign-in-form.tsx`, `apps/web/src/features/auth/lib/validators.ts`, `apps/web/src/features/auth/lib/feedback.ts`) e `peers` (falhar nomeando o pacote duplicado quando `bun pm ls --all` do consumidor resolve mais de uma versão de `drizzle-orm`, `better-auth`, `react` ou `@tanstack/react-form`), invariantes do ADR-0001 e do ADR-0003 — `scripts/test-consumer-mono.ts`
  - Depends on: T11
  - Done when: `no-copy` passa com consumidor sem nenhum dos caminhos e falha, com o caminho na mensagem, para cada um deles presente; `peers` passa com uma versão de cada peer e falha, nomeando o pacote, com uma saída falsa de `bun pm ls --all` que lista duas versões de `react`.

- [ ] T17 [AC-1] Preencher `ref` em `scripts/consumer-mono.json` com o sha de tc96-mono `main` depois do merge do PR da CORE-03 (a web já no core) — `scripts/consumer-mono.json`
  - Depends on: T1; CORE-01 e CORE-03 mergeadas (entrada)
  - Done when: o arquivo tem um sha que existe em tc96-mono `main` e a validação da T5 aceita o arquivo.

- [ ] T18 [AC-1] Rodar `bun run test:consumer:mono` com o `ref` pinado, com clone: sai com 0 e grava `.test-output/reports/consumer-mono.json` com `passed: true` e onze passos `passed` — `.test-output/reports/consumer-mono.json`
  - Depends on: T9, T12, T14, T15, T16, T17
  - Done when: a execução real, com clone, sai com 0 e o relatório tem `passed: true` e onze passos `passed`.

- [ ] T19 [AC-3] Rodar os mesmos onze passos com `CONSUMER_MONO_PATH` apontando para um checkout local de tc96-mono no `ref` pinado, sem clonar — `.test-output/reports/consumer-mono.json`
  - Depends on: T9, T11, T14, T15, T16, T17
  - Done when: a execução sai com 0, o relatório tem `passed: true` com onze passos `passed`, e o passo `fetch` passa sem clone.

### Phase 4 · CI (AC-4)

- [ ] T20 [AC-4] Criar `.github/workflows/consumer-check.yml` com gatilhos `pull_request`, `push` em `main`, `schedule` com cron `0 9 * * 1` (proposto: segunda, 09:00 UTC) e `workflow_dispatch`; passos: checkout, `oven-sh/setup-bun` com `bun-version-file: package.json`, cache do bun, `bun install --frozen-lockfile`, `bun run test:consumer:mono` com `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`, upload do relatório com `if: always()`; `timeout-minutes: 20`; `concurrency` com grupo `consumer-check-${{ github.ref }}` e `cancel-in-progress: true`, modelado no `check.yml` do tc96-mono — `.github/workflows/consumer-check.yml` [GAP: o tc96-mono é privado? Se for, `GH_TOKEN` precisa de um token com leitura em `secrets` — decides: dono] [GAP: frequência do cron (semanal proposta) — decides: dono]
  - Depends on: T18
  - Done when: uma execução do workflow em pull request fica verde e anexa `consumer-mono.json` como artifact.

### Phase 5 · Gate de release (AC-5)

- [ ] T21 [P] [AC-5] Adicionar `release:check` = `bun run check && bun run test:consumer:mono && bun run pack:check` em `package.json` — `package.json` (`check` e `pack:check` nascem na CORE-01: T1 e T12 de `.specs/features/CORE-01-auth/tasks.md`)
  - Depends on: T18
  - Done when: `bun run release:check` executa `check`, depois `test:consumer:mono`, depois `pack:check`, e sai com 0 no `ref` pinado.

- [ ] T22 [P] [AC-5] Portar a skill `npm-release` para `.claude/skills/npm-release/SKILL.md`, copiada de `tc96-parttens/.claude/skills/npm-release/SKILL.md`, com tag `core-auth-vX.Y.Z`, branch `chore/release-core-auth-X.Y.Z`, `release:check` incluindo o consumer check e a regra de que não há release com o check vermelho: se o vermelho é do template, abre-se issue no tc96-mono e o release espera — `.claude/skills/npm-release/SKILL.md`
  - Depends on: T18
  - Done when: a skill recusa seguir para `gh release create` sem `test:consumer:mono` verde e nomeia os padrões de tag e de branch.

### Phase 6 · Polish

- [ ] T23 [—] Descrever o ciclo de desenvolvimento no `README.md`: `--only <passo>`, `--keep`, `CONSUMER_MONO_PATH` e as variáveis de token, com um comando de exemplo para cada um — `README.md`
  - Depends on: T4, T10, T11
  - Done when: o README cita as duas flags e as duas variáveis, cada uma com um exemplo de comando.

### Order

- Phase 1: T1, T2 e T3 podem começar juntas; T4 depois de T1.
- Phase 2: T5 depois de T1; T6 depois de T5; T7 depois de T6; T8 e T9 depois de T7; T10 depois de T6. A ordem interna do runner segue a ordem dos passos da entrada (proposed).
- Phase 3: T11 depois de T6; T12 depois de T11; T13 depois de T12; T14 depois de T8 e T11; T15 depois de T14; T16 depois de T11; T17 depois de T1 e das CORE-01 e CORE-03 mergeadas; T18 depois de T9, T12, T14, T15, T16 e T17; T19 depois de T9, T11, T14, T15, T16 e T17.
- Phase 4: T20 depois de T18 (o workflow vem depois do script).
- Phase 5: T21 e T22 juntas, depois de T18 (o gate vem depois do script).
- Phase 6: T23 depois de T4, T10 e T11.

### Coverage

| Criterion | Tasks |
| --- | --- |
| AC-1 | T7, T8, T9, T12, T14, T15, T16, T17, T18 |
| AC-2 | T6 |
| AC-3 | T11, T19 |
| AC-4 | T20 |
| AC-5 | T21, T22 |
| AC-6 | T1, T4 |

### Open questions

- [GAP: o tc96-mono é privado? Se for, o workflow precisa de um token com leitura (fine-grained PAT ou GitHub App) em `secrets` — decides: dono]
- [GAP: frequência do cron (semanal proposta, `0 9 * * 1`) — decides: dono]
