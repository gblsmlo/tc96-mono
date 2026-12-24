# 0021. A entrega confere na máquina só o que mudou

Status: accepted · Date: 2026-12-24 · Supersedes: — · Superseded by: —

## Context

Os guias pediam `bun run check`, a suíte inteira, antes de cada pull request, e
o hook de push rodava os testes de todos os dependentes, diretos e indiretos.
Pela [0019](0019-moon-as-task-runner.md), uma mudança no `bun.lock` rodava
todas as tarefas também na máquina. O CI já roda, em cada pull request, tudo o
que a mudança afeta e, em `main`, tudo.

Medido no commit `33c549e`, com o moon 3.0.0-alpha.2:

- uma mudança em `packages/core/tasks` escolhe 12 testes com todos os
  dependentes e 9 com os diretos;
- o teste da api leva 16 s e rodava em qualquer mudança, porque um arquivo dele
  varria o repositório inteiro.

## Decision

Na máquina, `bun run test:changed` confere os tipos e os testes dos workspaces
mudados e dos que declaram um deles diretamente. Todo passo local de uma entrega
chama esse comando, o hook de push incluído. O resto é do CI, que não muda.

Da 0019 muda só a consequência local: uma mudança no `bun.lock` ou em outro
arquivo fora de todo workspace não roda nada na máquina, e o comando nomeia o
arquivo como deixado para o CI. No CI ela continua rodando todas as tarefas.

## Options considered

| Option | For | Against |
|---|---|---|
| Manter `bun run check` antes do pull request | a máquina prova tudo | repete o CI em cada entrega |
| Todos os dependentes na máquina, como o CI | nenhum teste afetado espera o CI | uma mudança num pacote de base chega a quase todos os workspaces |
| Só os workspaces mudados | o menor tempo | quem usa o contrato mudado só quebra no CI |
| Mudados e dependentes diretos (escolhida pelo dono) | pega quem usa o contrato mudado | a quebra num dependente indireto aparece só no CI |

## Consequences

- Uma quebra num dependente indireto, ou causada por um arquivo da raiz, aparece
  no pull request, não na máquina.
- Os workspaces com testes que leem o repositório inteiro continuam rodando em
  toda mudança de workspace. O `no-verified-bypass.test.ts` saiu da api para o
  `@tc96/package-checks`, e a api só roda quando a mudança a alcança.
- Sem o merge base com `origin/main` o comando falha: escopo desconhecido não é
  aprovação.
- O `bun run check` continua existindo, para quando alguém pede a suíte inteira e
  para a prova de um projeto recém-iniciado.

## Follow-up

| Change | Where | Tracked in |
|---|---|---|
| Publicar a mesma regra na origem (`TEST-08`, `TEST-10`, `TOOL-12`) | plugin tc96 0.37.0, `tc96-claude` | — |
