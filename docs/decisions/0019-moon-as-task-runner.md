# 0019. O moon é o responsável pelas tarefas

Status: accepted · Date: 2026-12-23 · Supersedes: — · Superseded by: —

## Context

O repositório escolhia o que testar com o planner do `tc96-ci-kit` e não tinha
cache de tarefas. O moon entrou nos PRs #206, #207 e #209, foi revertido no
#210 e volta pelo #211.

Medido no #206, com o moon 2.6.10:

- hook de push com todos os testes: 173 s no planner, 105 s no moon sem cache
  e 0,75 s com cache;
- em 44 PRs já mesclados, nenhum pacote que o planner testa ficou de fora.

## Decision

O moon decide quais tarefas rodam, em que ordem e o que vem do cache. O comando
de cada tarefa continua no `package.json` do workspace, e o Bun o executa. A
versão é a `3.0.0-alpha.2`, fixada na raiz e em `.moon/workspace.yml`.

## Options considered

| Option | For | Against |
|---|---|---|
| Manter o planner do `tc96-ci-kit` | nada muda; escolhe por import | sem cache; mais um mapa para manter |
| moon 2.6.10 | versão estável, a das medidas acima | a configuração já está escrita e conferida na v3 |
| moon 3.0.0-alpha.2 (escolhida pelo dono) | é a versão com que o #211 passou no CI | é alpha: a configuração pode mudar até a 3.0 |

## Consequences

- Um arquivo lido fora da pasta do workspace entra nos `inputs` da tarefa; sem
  isso, o cache pode dar um verde falso. O `ci-moon.yml` confere isso toda noite.
- Uma mudança no `bun.lock` ou em outro arquivo da raiz roda todas as tarefas.
- Formatação, lint e `actionlint` continuam fora do moon.
- Subir a versão do moon é um pull request próprio.

## Follow-up

| Change | Where | Tracked in |
|---|---|---|
| Entrada do moon no `main` | `.moon/`, `ci.yml` | #211 |
| Trocar a alpha pela 3.0 estável | `package.json`, `.moon/workspace.yml` | — |
