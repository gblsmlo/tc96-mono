# @tc96/affected-tests

O que o plano de CI tem de próprio deste repositório (kind `runner`, privado). O plano em si (quais jobs e quais testes cada mudança roda) vem do [`@tc96/ci-kit`](https://github.com/gblsmlo/tc96-ci-kit), fixado por commit no `package.json` da raiz; as regras deste repositório ficam em [`.github/ci/plan.json`](../../../.github/ci/plan.json).

```sh
bun run test:affected                       # testes afetados contra main (tc96-affected)
bun run test:affected --base origin/main    # outra base
bun run test:affected --dry-run             # mostra o comando e não roda
bun run ci:plan --base origin/main          # quais jobs a mudança roda, em JSON (tc96-ci plan)
bun run ci:local --base origin/main         # roda esses jobs na ordem, pelos mesmos scripts ci:<job> do CI
bun run ci:unit --scope affected            # all | affected | none
bun run ci:typecheck --scope affected       # all | affected | none; sem argumento, affected contra main
```

## O que mora aqui

- `src/typecheck.ts`, o `ci:typecheck`: o kit planeja o job `typecheck`, mas não tem comando que o rode. Ele confere os tipos dos workspaces que a mudança afeta, com as mesmas regras dos testes: `all` em todo workspace; `affected` nos tocados, nos que dependem deles e nos que leem a mudança, em paralelo e sem parar na primeira falha; `none`, nada. Um arquivo fora de todo workspace que nenhuma regra mapeia confere todos.
- `test/plan-config.test.ts`: o `plan.json` é válido, todo job do repositório roda sem o label `ci` quando um arquivo casa com os globs dele (`unlabeled`), e todo workspace cujos testes montam o caminho da raiz a partir de `import.meta.dir` está em `repositoryWide` ou em `readers`. Ele falha e nomeia o workspace quando não está.

## As regras deste repositório (`.github/ci/plan.json`)

- `jobs`: `build-api`, `env-leak` e `workflows`, cada um com os globs que o ligam.
- `unlabeled`: os três. Sem o label `ci`, um pull request roda cada job cujos globs casam com um arquivo mudado. Um arquivo fora de todo workspace (lockfile, config da raiz, `.github/`) roda todos os testes, mas só os jobs do repositório cujos globs ele casa; com o label `ci`, roda todos.
- `documents`: `README.md`, `AGENTS.md` e `docs/` não selecionam teste nenhum. Um `README.md` ou `AGENTS.md` fora de um workspace (como `packages/tooling/AGENTS.md`) também é documento.
- `readers`: `CHANGELOG.md` e `.tc96-template.json` selecionam só `@tc96/template`, sem os dependentes, porque o teste dele os lê.
- `repositoryWide`: quando algum workspace muda, entram também, sem os dependentes, os que leem os arquivos de todos os outros sem depender deles: `@tc96/package-checks`, `@tc96/auth-schemas` (a fonte única dos papéis), `@tc96/api` (a varredura do `emailVerified`), `@tc96/ui` (os nomes antigos do layout de página) e este runner.

## Limites

- No pull request, o CI roda só os testes afetados; um push em `main` roda todos. Antes de abrir o PR, `bun run check` continua sendo a prova completa.
- A detecção de testes que leem a raiz olha só `resolve(...)` e `join(...)` a partir de `import.meta.dir` com trechos entre aspas simples. Um caminho montado de outro jeito escapa dela.
- O `ci:local` chama o `ci:typecheck` sem `--base`, então confere os tipos contra `main`, não contra a base passada a ele.
- O `ci:local` não tem `--dry-run`; o `test:affected` tem.
- O `ci:unit` e o `test:affected` do kit rodam um workspace por vez (`bun run --sequential`); o planner anterior rodava em paralelo.
- Testar o YAML com o `act`: os eventos falsos ficam em `.github/ci/events/`. O `act` não lê um worktree do git com `extensions.worktreeConfig`; rode-o num clone comum. Com `-n` ele não avalia os `if:` que leem as saídas do job `plan`; rode sem `-n`.
