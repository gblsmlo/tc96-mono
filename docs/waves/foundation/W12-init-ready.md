Status: Draft

# W12: Pronto para o primeiro projeto

## Resultado

A skill `project-init` cria um projeto a partir do scaffold, e o projeto nasce verde, com a documentação no lugar e dono do próprio código.

## Issues

Fecha #135 e #116. Decide a #59.

## Estado de hoje

- Um projeto nasce com `bun run template:init <scope>`, rodado dentro de um clone (`docs/process/template.md`, seção 1).
- [../../process/template.md](../../process/template.md), seções 2 a 4, e o `bun run template:check` descrevem portar para os projetos as mudanças do template. O dono decidiu em 2026-12-16 que um projeto iniciado é dono do código e não recebe mais atualização.
- A #135 pede um comando que cria o projeto em uma pasta vazia, pergunta os nomes e deixa escolher as funcionalidades. O contrato dela não foi aprovado.
- A skill `project-init` mora no repositório tc96-claude e ainda não existe.

## Em escopo

- O que a skill precisa do scaffold: um comando de início que roda sem pergunta, com os nomes vindos de argumentos, e que diz o que fez.
- A regra de atualização reescrita: sai o porte de mudanças para os projetos, com o que isso tira do repositório (o `template:check`, a linha "Ação no projeto" do `CHANGELOG.md`). Uma ADR nova substitui a parte da 0007 que fala disso.
- O que o início tira do projeto novo: o histórico e as waves do scaffold, as ADRs que só falam do scaffold, as auditorias.
- O que o início deixa: a estrutura de `docs/`, as guidelines, o processo, e uma `vision.md`, um `naming.md` e um roteiro de waves vazios para o projeto preencher.
- Os apps opcionais, `apps/mobile` e `apps/desktop`, escolhidos por argumento; o projeto que não os leva não fica com dependência, regra nem job deles ([0020](../../decisions/0020-optional-native-apps.md)).
- A decisão sobre a #135: fechada pela skill, ou reduzida ao que sobrar.
- #116: a entrada do `CHANGELOG.md` que falta, escrita pelo dono.
- O primeiro projeto criado pela skill, como prova.

## Fora de escopo

- Escolher funcionalidades no início, fora os apps opcionais: a baseline é rígida ([../../product/vision.md](../../product/vision.md), princípio 2).
- Projeto de app único.
- A skill em si: é escrita no tc96-claude; esta wave prepara o scaffold e prova o encontro dos dois.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W12-AC1 | Em uma pasta vazia, a skill cria o projeto sem que a pessoa clone o scaffold à mão | a execução, registrada na nota de entrega |
| W12-AC2 | O projeto novo passa em `bun run check` sem edição (BUD-01) | o comando no projeto novo |
| W12-AC3 | O projeto novo não tem o histórico, as waves nem as auditorias do scaffold, e tem a estrutura de `docs/` | a árvore do projeto novo |
| W12-AC4 | Nenhum documento nem comando do scaffold fala em portar atualização para um projeto | `git grep` e a ADR nova |
| W12-AC5 | O início roda de novo com os mesmos nomes sem estragar nada | a segunda execução |
| W12-AC6 | A #135 está fechada ou reescrita | o board |

## Decisões em aberto

| # | Pergunta | Quem decide |
| --- | --- | --- |
| 1 | O `.tc96-template.json` fica no projeto, só como registro de origem, ou sai junto com o `template:check`? | dono |
| 2 | A #59 (script de manutenção de pull request) entra na baseline ou vai para `backlog`? | dono |

## Itens abertos

—
