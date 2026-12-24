# CI do tc96-mono

Este documento define o que pretendemos do CI: o que ele prova, quando roda cada prova e por quê. Os comandos ficam no [`AGENTS.md`](../../AGENTS.md); quais tarefas cada mudança roda é decidido pelo [moon](https://moonrepo.dev), pelas entradas declaradas em [`.moon/`](../../.moon) e no `moon.yml` de cada workspace que lê arquivos fora da própria pasta. O [`@tc96/ci-kit`](https://github.com/gblsmlo/tc96-ci-kit), fixado por commit no `package.json` da raiz, continua dando os hooks e as actions `ci-ok`, `main-health` e `release`. Quando o código e este documento divergirem, o código diz o que o CI faz e este documento diz o que pretendíamos: a divergência é um defeito de um dos dois, e se corrige no que estiver errado.

## Sumário

1. [O que pretendemos](#1-o-que-pretendemos)
2. [Os workflows](#2-os-workflows)
3. [Os jobs do `ci.yml`](#3-os-jobs-do-ciyml)
4. [Na máquina](#4-na-máquina)
5. [Como mudar o CI](#5-como-mudar-o-ci)
6. [Lacunas](#6-lacunas)

---

## 1. O que pretendemos

| Intenção | Como o CI a cumpre | Onde |
| --- | --- | --- |
| **Uma porta só para o merge.** Um pull request entra quando um check passa, não quando alguém confere seis. | O job `ci-ok` junta todos os jobs do `ci.yml` e passa quando cada um passou ou foi pulado. Um job pulado por `if:` conta como sucesso; um workflow pulado por `paths:` deixaria o check pendente, por isso nenhum workflow do portão usa `paths:`. | `.github/workflows/ci.yml` (`ci-ok`) |
| **No pull request, só o que a mudança pode quebrar; em `main`, tudo.** O pull request é rápido; `main` é a prova completa de cada commit. | O job `moon` roda, num pull request, só as tarefas que os arquivos mudados afetam e as que dependem delas. Em `main` (e em `workflow_dispatch`), todas as tarefas; a que não mudou de entrada vem do cache do moon, que o `ci-moon.yml` confere toda noite. | seção 3 |
| **O mesmo comando na máquina e no CI.** Um job vermelho se reproduz sem adivinhar o YAML. | Cada tarefa do moon chama o script `bun run` do `package.json` do workspace, e o `moon ci` do CI roda igual na máquina. | `package.json`, `.moon/`, seção 4 |
| **Reproduzível.** O CI de hoje e o de daqui a um mês rodam o mesmo código. | O Bun do `packageManager`; `bun install --frozen-lockfile`, que falha com um lockfile velho; as actions fixadas por SHA, com a versão num comentário; `actionlint` e `zizmor` em versões fixadas, com o `sha256` conferido. | `.github/actions/setup`, `ci.yml` (`workflows`) |
| **Menor privilégio.** Um workflow só pode o que precisa. | `permissions: contents: read` por padrão; `persist-credentials: false` em todo checkout; o `zizmor` reprova o que for de severidade média para cima. | `ci.yml`, `e2e.yml` |
| **O caro só sob demanda.** O navegador custa tempo; não roda a cada push. | A suíte de navegador roda pelo label `e2e` ou pela aba Actions, e cada push seguinte do pull request com o label roda de novo. | `e2e.yml` |
| **Rascunho barato.** Um pull request em rascunho ainda não pede a prova inteira. | Rascunho roda só `static`; só documentos não afeta tarefa nenhuma do moon. | seção 3 |
| **Nenhuma variável de servidor no navegador.** Um segredo no bundle do cliente é um vazamento, não um bug de tipo. | A tarefa `env-leak` builda o admin e a web e falha quando uma variável de servidor aparece no bundle do cliente, sempre que a mudança toca um cliente ou o que ele importa. | `packages/tooling/env-leak-check/moon.yml` |

---

## 2. Os workflows

| Workflow | Quando roda | O que faz | No portão (`ci-ok`) |
| --- | --- | --- | --- |
| [`ci.yml`](../../.github/workflows/ci.yml) | todo pull request (aberto, novo push, reaberto, saído do rascunho), push em `main`, `workflow_dispatch` | `static`, `moon` e `workflows` em paralelo; o `ci-ok` junta | é o portão |
| [`ci-moon.yml`](../../.github/workflows/ci-moon.yml) | todo dia às 05:17 UTC, ou `workflow_dispatch` | em `main`, `test` e `typecheck` com o cache que o `ci.yml` salvou e depois sem cache; falha quando passa com cache e falha sem, o falso verde do cache | não |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | `workflow_dispatch`, um pull request com o label `e2e`, ou chamado pelo `nightly.yml` | a suíte Playwright de `apps/playwright` sobre os três apps, num Postgres de serviço, com o relatório como artefato por 14 dias | não |
| [`nightly.yml`](../../.github/workflows/nightly.yml) | todo dia às 04:41 UTC, ou `workflow_dispatch` | o `e2e.yml`, só quando `main` mudou desde o último nightly verde; mantém aberta uma issue com o label `nightly-red` enquanto ele falha | não |

Um push novo num pull request cancela o `ci.yml` que ainda roda nele; em `main`, cada commit guarda o próprio resultado.

---

## 3. Os jobs do `ci.yml`

| Job | Comando | O que prova | Quando entra |
| --- | --- | --- | --- |
| `static` | `ci:static` (`bun fmt --check`, o teste do check e o check dos links e do tamanho de cada `AGENTS.md`) | o formato, os links e o tamanho dos docs que o agent lê | sempre |
| `moon` | `moon ci` num pull request, `moon run` nos outros eventos, com as tarefas `:test`, `:typecheck`, `apps/api:build` e `packages/tooling/env-leak-check:env-leak` | os testes, os tipos, o bundle de produção da api e nenhuma variável de servidor no bundle do admin e da web | fora do rascunho; no pull request, cada tarefa só quando a mudança a afeta |
| `workflows` | `ci:workflows` (`actionlint` e `zizmor --min-severity medium`) | o YAML dos workflows e a segurança deles | fora do rascunho, quando um arquivo de `.github/**` mudou; sempre fora de pull request |
| `ci-ok` | a action `ci-ok` do kit | todos os anteriores passaram ou foram pulados | sempre |
| `health` | a action `main-health` do kit | mantém aberta uma issue com o label `ci-red` enquanto `main` está vermelho, e a fecha quando volta ao verde | push em `main`, `workflow_dispatch` |
| `release` | a action `release` do kit | cria a tag `v<version>` e o release do `version` do `package.json` da raiz, uma vez por versão, só quando o `ci-ok` do commit passou | push em `main`; sem versão nova, termina em segundos |

O que afeta cada tarefa:

| A mudança | Tarefas |
| --- | --- |
| pull request em rascunho | nenhuma; só `static` |
| só documentos (`README.md` e `AGENTS.md` da raiz, `docs/`, `test-cases/README.md`) | nenhuma |
| um arquivo fora de todo workspace (o lockfile, uma config da raiz, `.github/`, `.moon/`, `test-cases/`) | todas |
| um arquivo de um workspace | as dele, as dos workspaces que dependem dele, direta ou indiretamente, e as que declaram o caminho como entrada (`apps/api:build`, `env-leak`, e o `test` dos workspaces que leem o repositório inteiro) |
| push em `main`, `workflow_dispatch` | todas, as sem mudança vindas do cache |

O cache do moon passa de uma execução para outra pelo `actions/cache` (`.moon/cache/blobs`, `manifests` e `objects`). Um workspace que importa outro pelo código-fonte entra no hash pela tarefa interna `sources`, encadeada pelas dependências; sem ela, mudar uma dependência indireta deixaria o teste verde do cache.

---

## 4. Na máquina

- **Antes de abrir o pull request, `bun run test:changed`.** Roda o `test` e o `typecheck` dos workspaces mudados e dos que declaram um deles diretamente. O que muda fora de todo workspace (o lockfile, uma config da raiz) não aumenta o escopo: o comando nomeia esses arquivos como deixados para o CI. A suíte inteira é do CI ([0021](../decisions/0021-local-checks-follow-the-change.md)). O pull request diz o que rodou na máquina.
- **Para reproduzir o CI, `bunx moon ci :test :typecheck apps/api:build packages/tooling/env-leak-check:env-leak --base origin/main --affected-depth deep`.** É o comando do job `moon`; o `ci:workflows` precisa de `actionlint` e `zizmor` no PATH.
- **Os hooks do git** vêm do `@tc96/ci-kit`, dependência do workspace `@tc96/hooks`, pelo `lefthook.yml` e se instalam no `bun install` (`prepare`, em `.githooks/`): no commit, `ci:staged` (`bun fmt` e `oxlint --fix` só nos arquivos staged); no push, `ci:static` e depois `ci:affected`, o nome que o kit chama, que roda o `test:changed`. Pule com `LEFTHOOK=0` ou `--no-verify`.
- **Para iterar,** os comandos escopados de [`TESTING.md`](testing.md), seção 8.
- **Para rodar tudo na máquina,** `bun run check` (`format:check`, `lint`, `typecheck`, `test`, `test:tooling`), só quando alguém pede; não é um passo da entrega.
- **Para testar o YAML,** o `act`, com os eventos falsos de `.github/ci/events/`.

---

## 5. Como mudar o CI

- **Uma prova nova de um workspace:** uma tarefa no `moon.yml` dele, que chama um script do `package.json`, com os caminhos que ela lê fora da pasta em `inputs`, e o alvo na lista do job `moon`. Declarar `inputs` troca o padrão `**/*`: repita-o para a tarefa continuar vendo a própria pasta.
- **Um teste que lê um arquivo fora do próprio workspace:** o caminho entra nos `inputs` do `test` no `moon.yml` dele. Sem isso, o pull request que muda só aquele arquivo não roda o teste.
- **Uma pasta nova na raiz:** entra nos `implicitInputs` de `.moon/tasks/all.yml`; fora dela, uma mudança ali não afeta tarefa nenhuma.
- **Uma prova que não é de workspace:** um job no `ci.yml`, no `needs` do `ci-ok`. Sem o último passo, ele roda mas não segura o merge.
- **Uma action nova:** fixada por SHA, com a versão num comentário, checkout com `persist-credentials: false`, e o job `workflows` verde (`actionlint` e `zizmor`).
- **Uma ferramenta baixada no CI:** versão fixada e `sha256` conferido, como o `actionlint`.
- **Uma mudança que o projeto nascido do template precisa portar** (um workflow, um secret, um label) entra no `CHANGELOG.md` pela mão do dono, com a linha `Ação no projeto:`. Um agent não escreve o changelog: diz no pull request o que o projeto precisa portar.

---

## 6. Lacunas

O que ainda não está como pretendemos:

- **O `ci-ok` não é obrigatório.** A intenção é marcar só o `ci-ok` como check obrigatório de `main`, mas a API do GitHub responde `403` para a proteção de branch e para os rulesets deste repositório ("Upgrade to GitHub Pro or make this repository public to enable this feature"). Até isso mudar, o merge depende de alguém olhar o `ci-ok`. A saída (GitHub Pro, repositório público, ou aceitar a revisão à mão) é decisão do dono.
- **O pull request não roda a suíte inteira.** Os testes afetados dependem de cada teste que lê um arquivo fora do próprio workspace declarar o caminho em `inputs`; o `moon-inputs.test.ts` do `@tc96/package-checks` confere só que um workspace cujo teste lê a raiz declara algum caminho de fora, não que declara todos. Um caminho esquecido só o push em `main` pega, porque é lá que tudo roda.
- **A máquina não prova os dependentes indiretos nem o que muda fora de todo workspace.** Uma quebra ali aparece no pull request, não antes dele.
- **O navegador fica fora do portão.** Uma regressão que só a suíte Playwright vê aparece apenas quando alguém põe o label `e2e` ou roda o workflow à mão.
