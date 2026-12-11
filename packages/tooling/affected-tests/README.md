# @tc96/affected-tests

Roda só os testes dos workspaces que uma mudança toca, dos que dependem deles e dos que leem a mudança (kind `runner`, privado).

```sh
bun run test:affected                       # compara com main
bun run test:affected --base origin/main    # outra base
bun run test:affected --dry-run             # mostra o comando e não roda
```

## O que ele faz

1. Lista a mudança: `git diff <base>...HEAD`, as edições ainda sem commit e os arquivos novos que o git não ignora.
2. Liga cada arquivo ao workspace que o contém (o de pasta mais funda). Para os arquivos da raiz:
   - `README.md`, `AGENTS.md` e `docs/` não selecionam nada, porque nenhum teste os lê (`DOCUMENTS`);
   - `CHANGELOG.md` e `.tc96-template.json` selecionam só `@tc96/template`, sem os dependentes, porque o teste dele os lê (`ROOT_READERS`);
   - qualquer outro (`bun.lock`, `bunfig.toml`, `package.json`, `.github/`, `docker-compose.yml`) seleciona todos, porque nada o liga a um só.
3. Quando algum workspace muda, entram também, sem os dependentes, os que leem os arquivos de todos os outros sem depender deles (`REPOSITORY_WIDE`): `@tc96/package-checks`, `@tc96/auth-schemas` (a fonte única dos papéis), `@tc96/api` (a varredura do `emailVerified`) e este runner.
4. Roda `bun run --parallel --no-exit-on-error --filter '...<tocado>' --filter <leitor> test`. O `...` traz os dependentes; um leitor roda sem os dele. Com `...`, os dependentes de `@tc96/auth-schemas` e de `@tc96/package-checks` (api, web, e2e e os `auth-*`) entrariam em qualquer mudança.

Um teste que monta o caminho da raiz do repositório a partir de `import.meta.dir` precisa estar num workspace de `REPOSITORY_WIDE` ou de `ROOT_READERS`: `test/select.test.ts` falha e nomeia o workspace quando não está.

Saída: a do comando de teste; 0 quando nada mudou; 1 para um argumento errado; 2 quando o git não lista a mudança (uma base que não existe).

## Por que assim

Medido no tc96-mono em 2026-11-29 (Bun 1.4.4-canary.1):

- `--no-exit-on-error`: sem ele, o primeiro workspace que falha cancela os outros. Num defeito em `@tc96/tasks`, só 4 das 8 falhas apareceram.
- Nunca `bun test --changed` dentro dos workspaces: o grafo dele não segue um import de outro workspace pelo nome. No mesmo defeito, `@tc96/database` e `@tc96/api` responderam `no test files are affected` e passaram.
- Sem Turborepo: o `turbo run test --affected` escolheu os mesmos 8 workspaces no mesmo tempo (cerca de 12 s), não selecionou nada para uma mudança em `bunfig.toml`, e na raiz quebraria o B16.

## Limites

- No pull request, o CI roda só os testes afetados; um push em `main` roda todos (veja o modo CI abaixo). Antes de abrir o PR, `bun run check` continua sendo a prova completa.
- A detecção de testes que leem a raiz olha só `resolve(...)` e `join(...)` a partir de `import.meta.dir` com trechos entre aspas simples. Um caminho montado de outro jeito escapa dela.
- Um arquivo de configuração da raiz roda tudo, mesmo quando a mudança não afeta teste nenhum.
- Não roda o `typecheck` nem o Playwright (`bun run test:e2e`).

## Modo CI

O mesmo runner decide o que o CI roda (`src/ci.ts`, regras em `src/plan.ts`):

```sh
bun run ci:plan --base origin/main     # quais jobs a mudança roda, em JSON
bun run ci:local --base origin/main    # roda esses jobs na ordem, pelos mesmos scripts ci:<job> do CI
bun run ci:unit --scope affected       # all | affected | none
bun run ci:typecheck --scope affected  # all | affected | none
```

- Os jobs fixos são `static` (`format:check` e o check dos links do `AGENTS.md`), `typecheck` e `unit`. Os do repositório ficam em `.github/ci/plan.json`, cada um com os globs que o ligam: aqui, `env-leak` (os apps de cliente e o que eles importam) e `workflows` (`actionlint` e `zizmor` sobre `.github`).
- Pull request em rascunho, ou só com documentos: só `static`. Arquivo fora de todo workspace (lockfile, config da raiz, `.github/`): todos os jobs e todos os testes. Caso contrário: os jobs fixos com os testes afetados, mais cada job do repositório cujos globs casam com um arquivo mudado.
- Push em `main`, `workflow_dispatch`, `schedule` e `merge_group`: todos os jobs e todos os testes.
- `.github/workflows/ci.yml` roda um job por item do plano, em paralelo, e o job `ci-ok` junta os resultados: é o único check a marcar como obrigatório, porque um job pulado por `if:` conta como sucesso e um workflow pulado por `paths:` deixaria o check pendente.
- `ci:workflows` precisa de `actionlint` e `zizmor` no PATH (`brew install actionlint zizmor`); o job do CI instala as versões fixadas.
- Testar o YAML com o `act`: os eventos falsos ficam em `.github/ci/events/`. O `act` não lê um worktree do git com `extensions.worktreeConfig`; rode-o num clone comum. Com `-n` ele não avalia os `if:` que leem as saídas do job `plan`; rode sem `-n`.
