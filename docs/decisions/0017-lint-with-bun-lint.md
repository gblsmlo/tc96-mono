# 0017. O lint roda com `bun lint`, não com `oxlint`

Status: accepted · Date: 2026-12-20 · Supersedes: — · Superseded by: —

## Context

A auditoria `project-audit` deu `decide` em `tool.linter`: o script `lint`
rodava `oxlint && knip`, e o harness tc96 usa `bun lint`. Os dois leem o mesmo
`.oxlintrc.json`. A diferença era só o comando: o hook de edição do plugin tc96
corrige cada arquivo com `bun lint --fix`, e o `lint` do projeto e o pre-commit
(`ci:staged`) rodavam `oxlint`.

Conferido em 2026-12-20, com Bun 1.5.0 e oxlint 1.89.0:

- no repositório inteiro, os dois dão os mesmos 9 avisos e saem com 0;
- um import de `@tc96/database` plantado em `packages/core/tasks/src` dá o
  mesmo erro `no-restricted-imports` nos dois, e o `bun lint` do repositório
  inteiro sai com 1.

## Decision

O `lint` roda `bun lint --no-script && knip`, e o `ci:staged` corrige os
arquivos em stage com `bun lint --no-script --fix`. O `.oxlintrc.json` continua
sendo a configuração.

## Options considered

| Option | For | Against |
|---|---|---|
| Manter `oxlint && knip` | nada muda | o comando do projeto difere do hook do tc96 |
| `bun lint --no-script && knip` (escolhida) | o mesmo comando no script, no pre-commit e no hook do tc96; uma ferramenta a menos chamada à parte | a documentação do Bun não diz se o `bun lint` é estável; as regras e chaves podem mudar entre versões |

O `--no-script` é necessário: sem ele, o `bun lint` roda o script `lint` do
projeto quando existe um, e o script chamaria a si mesmo.

## Consequences

- Uma atualização do Bun refaz o caso plantado acima antes de confiar num
  `lint` verde, porque o `bun lint` muda com o Bun.
- O `bun lint` precisa do Bun 1.5.0: no 1.4.5 ele roda o script `lint` do
  projeto, que chama a si mesmo. O `packageManager` subiu para 1.5.0 antes
  desta decisão, num PR próprio.
- O `knip` continua no `lint`, depois do `bun lint`.
- O oxlint continua como devDependency de `@tc96/lint-rules`, cujo teste o roda
  direto.
