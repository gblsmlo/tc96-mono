# CI do tc96-mono

Este documento define o que pretendemos do CI: o que ele prova, quando roda cada prova e por quê. Os comandos ficam no [`AGENTS.md`](../../AGENTS.md); as regras exatas do plano (quais jobs e quais testes cada mudança roda) ficam no [`@tc96/ci-kit`](https://github.com/gblsmlo/tc96-ci-kit), fixado por commit no `package.json` da raiz, e as deste repositório em [`.github/ci/plan.json`](../../.github/ci/plan.json), explicadas no [README do `@tc96/affected-tests`](../../packages/tooling/affected-tests/README.md). Quando o código e este documento divergirem, o código diz o que o CI faz e este documento diz o que pretendíamos: a divergência é um defeito de um dos dois, e se corrige no que estiver errado.

## Sumário

1. [O que pretendemos](#1-o-que-pretendemos)
2. [Os workflows](#2-os-workflows)
3. [O plano do `ci.yml`](#3-o-plano-do-ciyml)
4. [Na máquina](#4-na-máquina)
5. [Como mudar o CI](#5-como-mudar-o-ci)
6. [Lacunas](#6-lacunas)

---

## 1. O que pretendemos

| Intenção | Como o CI a cumpre | Onde |
| --- | --- | --- |
| **Uma porta só para o merge.** Um pull request entra quando um check passa, não quando alguém confere seis. | O job `ci-ok` junta todos os jobs do `ci.yml` e passa quando cada um passou ou foi pulado. Um job pulado por `if:` conta como sucesso; um workflow pulado por `paths:` deixaria o check pendente, por isso nenhum workflow do portão usa `paths:`. | `.github/workflows/ci.yml` (`ci-ok`) |
| **No pull request, só o que a mudança pode quebrar; em `main`, tudo.** O pull request é rápido; `main` é a prova completa de cada commit. | O job `plan` decide os jobs e o escopo dos testes da mudança. Em `main` (e em `workflow_dispatch`), todos os jobs e todos os testes. | `bun run ci:plan`, seção 3 |
| **O mesmo comando na máquina e no CI.** Um job vermelho se reproduz sem adivinhar o YAML. | Cada job chama um script `bun run ci:<job>` da raiz; `bun run ci:local` roda, na ordem, os jobs que o plano escolhe, pelos mesmos scripts. | `package.json` (`ci:*`), seção 4 |
| **Reproduzível.** O CI de hoje e o de daqui a um mês rodam o mesmo código. | O Bun do `packageManager`; `bun install --frozen-lockfile`, que falha com um lockfile velho; as actions fixadas por SHA, com a versão num comentário; `actionlint` e `zizmor` em versões fixadas, com o `sha256` conferido. | `.github/actions/setup`, `ci.yml` (`workflows`) |
| **Menor privilégio.** Um workflow só pode o que precisa. | `permissions: contents: read` por padrão; `persist-credentials: false` em todo checkout; o `zizmor` reprova o que for de severidade média para cima. | `ci.yml`, `e2e.yml` |
| **O caro só sob demanda.** O navegador custa tempo; não roda a cada push. | A suíte de navegador roda pelo label `e2e` ou pela aba Actions, e cada push seguinte do pull request com o label roda de novo. | `e2e.yml` |
| **Rascunho barato.** Um pull request em rascunho ainda não pede a prova inteira. | Rascunho, ou só documentos, roda só `static`. | seção 3 |
| **Nenhuma variável de servidor no navegador.** Um segredo no bundle do cliente é um vazamento, não um bug de tipo. | O job `env-leak` builda o admin e a web e falha quando uma variável de servidor aparece no bundle do cliente, sempre que a mudança toca um cliente ou o que ele importa. | `.github/ci/plan.json`, `@tc96/env-leak-check` |

---

## 2. Os workflows

| Workflow | Quando roda | O que faz | No portão (`ci-ok`) |
| --- | --- | --- | --- |
| [`ci.yml`](../../.github/workflows/ci.yml) | todo pull request (aberto, novo push, reaberto, saído do rascunho), push em `main`, `workflow_dispatch` | o plano e os jobs que ele escolhe, em paralelo; o `ci-ok` junta | é o portão |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | `workflow_dispatch`, um pull request com o label `e2e`, ou chamado pelo `nightly.yml` | a suíte Playwright de `apps/playwright` sobre os três apps, num Postgres de serviço, com o relatório como artefato por 14 dias | não |
| [`nightly.yml`](../../.github/workflows/nightly.yml) | todo dia às 04:41 UTC, ou `workflow_dispatch` | o `e2e.yml`, só quando `main` mudou desde o último nightly verde; mantém aberta uma issue com o label `nightly-red` enquanto ele falha | não |

Um push novo num pull request cancela o `ci.yml` que ainda roda nele; em `main`, cada commit guarda o próprio resultado.

---

## 3. O plano do `ci.yml`

O job `plan` roda a action `plan` do `@tc96/ci-kit` (o mesmo plano de `bun run ci:plan`) e devolve a lista de jobs e o escopo dos testes (`all`, `affected` ou `none`). Cada job do `ci.yml` só roda quando está na lista.

| Job | Script | O que prova | Quando entra |
| --- | --- | --- | --- |
| `static` | `ci:static` (`bun fmt --check`, o teste do check e o check dos links e do tamanho de cada `AGENTS.md`) | o formato, os links e o tamanho dos docs que o agent lê | sempre |
| `typecheck` | `ci:typecheck --scope <escopo>` (`tsc --noEmit`) | os tipos, que o `bun test` não confere: `all` em todo workspace; `affected` nos mudados e nos que dependem deles | fixo, com o escopo do plano |
| `unit` | `ci:unit --scope <escopo>` (`tc96-ci unit`) | os testes: `all` roda o `test` de todo workspace, um por vez; `affected` roda o `test:affected` | fixo, com o escopo do plano |
| `build-api` | `ci:build-api` (`bun build` da api) | o bundle de produção da api, que o `bun test` e o `tsc` não montam | um arquivo mudado casa com os globs dele em `.github/ci/plan.json` |
| `env-leak` | `ci:env-leak` | o build de produção do admin e da web, e nenhuma variável de servidor no bundle deles | um arquivo mudado casa com os globs dele em `.github/ci/plan.json` |
| `workflows` | `ci:workflows` (`actionlint` e `zizmor --min-severity medium`) | o YAML dos workflows e a segurança deles | um arquivo de `.github/**` mudou |
| `ci-ok` | a action `ci-ok` do kit | todos os anteriores passaram ou foram pulados | sempre |
| `health` | a action `main-health` do kit | mantém aberta uma issue com o label `ci-red` enquanto `main` está vermelho, e a fecha quando volta ao verde | push em `main`, `workflow_dispatch` |
| `release` | a action `release` do kit | cria a tag `v<version>` e o release do `version` do `package.json` da raiz, uma vez por versão, só quando o `ci-ok` do commit passou | push em `main`; sem versão nova, termina em segundos |

O resumo das regras (as deste repositório estão no README do `@tc96/affected-tests`):

| A mudança | Jobs | Testes |
| --- | --- | --- |
| pull request em rascunho, ou só documentos (`README.md`, `AGENTS.md`, `docs/`) | `static` | nenhum |
| um arquivo fora de todo workspace (o lockfile, uma config da raiz, `.github/`) | com o label `ci`, todos; sem ele, os fixos e os de `plan.json` cujos globs casam | todos |
| o resto | os fixos, mais cada job de `plan.json` cujos globs casam | os afetados: os workspaces tocados, os que dependem deles e os que leem o repositório inteiro |
| push em `main`, `workflow_dispatch` | todos | todos |

---

## 4. Na máquina

- **Antes de abrir o pull request, `bun run check`.** É a prova completa (`format:check`, `typecheck`, `test`, `test:tooling`), e o pull request roda só os testes afetados. O pull request diz o que rodou na máquina.
- **Para reproduzir o CI, `bun run ci:local --base origin/main`.** Ele imprime o plano e roda os mesmos jobs, pelos mesmos scripts; o `ci:workflows` precisa de `actionlint` e `zizmor` no PATH.
- **Os hooks do git** vêm do `@tc96/ci-kit`, dependência do workspace `@tc96/hooks`, pelo `lefthook.yml` e se instalam no `bun install` (`prepare`, em `.githooks/`): no commit, `ci:staged` (`bun fmt` e `oxlint --fix` só nos arquivos staged); no push, `ci:static` e depois `ci:affected`. Pule com `LEFTHOOK=0` ou `--no-verify`.
- **Para iterar,** `bun run test:affected` (os testes afetados contra `main`) e os comandos escopados de [`TESTING.md`](testing.md), seção 8.
- **Para testar o YAML,** o `act`, com os eventos falsos de `.github/ci/events/`. Os limites dele (worktree, `-n`) estão no README do `@tc96/affected-tests`.

---

## 5. Como mudar o CI

- **Um job novo, ligado a caminhos:** uma entrada em `.github/ci/plan.json` com os globs, um script `ci:<job>` na raiz, um job no `ci.yml` com `if: contains(fromJSON(needs.plan.outputs.jobs), '<job>')`, e o job no `needs` do `ci-ok`. Sem o último passo, ele roda mas não segura o merge.
- **Uma prova que precisa rodar em todo pull request:** um passo de um job fixo (`static`, `typecheck` ou `unit`), no script `ci:<job>` dele; os jobs fixos são do `@tc96/ci-kit`.
- **Uma action nova:** fixada por SHA, com a versão num comentário, checkout com `persist-credentials: false`, e o job `workflows` verde (`actionlint` e `zizmor`).
- **Uma ferramenta baixada no CI:** versão fixada e `sha256` conferido, como o `actionlint`.
- **Uma mudança que o projeto nascido do template precisa portar** (um workflow, um secret, um label) entra no `CHANGELOG.md` pela mão do dono, com a linha `Ação no projeto:`. Um agent não escreve o changelog: diz no pull request o que o projeto precisa portar.

---

## 6. Lacunas

O que ainda não está como pretendemos:

- **O `ci-ok` não é obrigatório.** A intenção é marcar só o `ci-ok` como check obrigatório de `main`, mas a API do GitHub responde `403` para a proteção de branch e para os rulesets deste repositório ("Upgrade to GitHub Pro or make this repository public to enable this feature"). Até isso mudar, o merge depende de alguém olhar o `ci-ok`. A saída (GitHub Pro, repositório público, ou aceitar a revisão à mão) é decisão do dono.
- **O pull request não roda a suíte inteira.** Os testes afetados dependem de o `test/plan-config.test.ts` do `@tc96/affected-tests` ver cada leitor da raiz; um caminho montado fora do padrão que ele procura escapa, e só o push em `main` o pega. O `bun run check` na máquina continua sendo a prova completa antes do pull request.
- **O navegador fica fora do portão.** Uma regressão que só a suíte Playwright vê aparece apenas quando alguém põe o label `e2e` ou roda o workflow à mão.
